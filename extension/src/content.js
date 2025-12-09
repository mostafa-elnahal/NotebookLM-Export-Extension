// Content script to scrape NotebookLM messages
console.log('NotebookLM PDF Export: Content script loaded');

const SELECTORS = {
    CHAT_PAIR: '.chat-message-pair',
    CHAT_MESSAGE: 'chat-message',
    USER_CONTAINER: '.from-user-container',
    MESSAGE_CARD: '.mat-mdc-card',
    HEADING: '[role="heading"]',
    MESSAGE_TEXT_CONTENT: '.message-text-content',
    STRUCTURAL_ELEMENT: 'labs-tailwind-structural-element-view-v2',
    BULLET: '.bullet',
    PARAGRAPH: '.paragraph',
    CITATION_MARKER: '.citation-marker'
};

// Initialize script
function initializeContentScript() {
    // Send a ready message to the extension
    chrome.runtime.sendMessage({ action: 'contentScriptReady' });
}

function getMessages() {
    const messagePairs = document.querySelectorAll(SELECTORS.CHAT_PAIR);
    const messages = [];

    messagePairs.forEach((pair, index) => {
        // Each pair has two chat-message elements - user and assistant
        const chatMessages = pair.querySelectorAll(SELECTORS.CHAT_MESSAGE);

        chatMessages.forEach(message => {
            try {
                // Get message direction (from-user or to-user)
                const isUserMessage = message.querySelector(SELECTORS.USER_CONTAINER) !== null;

                // Get the message card content
                const messageCard = message.querySelector(SELECTORS.MESSAGE_CARD);
                if (!messageCard) return;

                // Get RTL/direction attributes
                const direction = messageCard.getAttribute('dir') || 'auto';
                const bidi = messageCard.style.unicodeBidi || 'isolate';

                let processedContent = [];

                // For user messages, extract from the heading element
                if (isUserMessage) {
                    const headingElement = messageCard.querySelector(SELECTORS.HEADING);
                    if (!headingElement) return;

                    // Get the text content from the p tag inside the heading
                    const textContent = headingElement.textContent.trim();
                    if (textContent) {
                        processedContent = [{
                            type: 'paragraph',
                            content: textContent,
                            indentLevel: 0,
                            paddingLeft: '0rem',
                            direction,
                            unicodeBidi: bidi
                        }];
                    }
                } else {
                    // For assistant messages, process structural elements
                    const messageContent = messageCard.querySelector(SELECTORS.MESSAGE_TEXT_CONTENT);
                    if (!messageContent) return;

                    const structuralElements = Array.from(messageContent.querySelectorAll(SELECTORS.STRUCTURAL_ELEMENT));
                    processedContent = structuralElements.map(element => {
                        const bullet = element.querySelector(SELECTORS.BULLET);
                        const paragraph = element.querySelector(SELECTORS.PARAGRAPH);

                        if (!paragraph) return null;

                        // Get padding/indentation
                        const paddingLeft = paragraph.style.paddingInlineStart || '0rem';
                        const indentLevel = bullet ? 1 : 0;

                        // Process text content with formatting
                        const textParts = [];
                        const childNodes = paragraph.childNodes;

                        childNodes.forEach(node => {
                            // Skip citation buttons
                            if (node.nodeType === Node.ELEMENT_NODE &&
                                (node.tagName === 'BUTTON' || node.classList?.contains(SELECTORS.CITATION_MARKER.substring(1)))) {
                                return;
                            }

                            // Handle bold text
                            if (node.nodeType === Node.ELEMENT_NODE && node.tagName === 'B') {
                                const text = node.textContent;
                                if (text) {
                                    textParts.push(`<strong>${text}</strong>`);
                                }
                                return;
                            }

                            // Handle spans with formatting classes
                            if (node.nodeType === Node.ELEMENT_NODE && node.tagName === 'SPAN') {
                                // Skip spans that contain citation buttons
                                if (node.querySelector(`button${SELECTORS.CITATION_MARKER}`)) {
                                    return;
                                }

                                const text = node.textContent;
                                if (!text) return;

                                if (node.classList.contains('code')) {
                                    textParts.push(`<code>${text}</code>`);
                                } else if (node.classList.contains('italic')) {
                                    textParts.push(`<em>${text}</em>`);
                                } else {
                                    textParts.push(text);
                                }
                                return;
                            }

                            // Handle plain text nodes
                            if (node.nodeType === Node.TEXT_NODE) {
                                const text = node.textContent;
                                if (text) {
                                    textParts.push(text);
                                }
                            }
                        });

                        return {
                            type: bullet ? 'bullet' : 'paragraph',
                            content: textParts.join(''),
                            indentLevel,
                            paddingLeft,
                            direction,
                            unicodeBidi: bidi
                        };
                    }).filter(Boolean); // Remove null entries
                }

                messages.push({
                    id: `${index}-${isUserMessage ? 'user' : 'assistant'}`,
                    type: isUserMessage ? 'user' : 'assistant',
                    processedContent,
                    styles: {
                        direction,
                        unicodeBidi: bidi
                    }
                });
            } catch (error) {
                console.error('Error processing message:', error);
            }
        });
    });

    return messages;
}

// Listen for messages from the popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'getMessages') {
        const messages = getMessages();
        sendResponse({ messages });
    }
    return true;
});

// Initialize when loaded
initializeContentScript();

// Observe DOM changes to detect new messages
const observer = new MutationObserver(() => {
    chrome.runtime.sendMessage({
        action: 'messagesUpdated',
        messages: getMessages()
    });
});

observer.observe(document.body, {
    childList: true,
    subtree: true
});
