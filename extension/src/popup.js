// Popup script
let messages = [];

document.addEventListener('DOMContentLoaded', () => {
    const messageContainer = document.getElementById('message-container');
    const exportPdfButton = document.getElementById('export-pdf');
    const exportMarkdownButton = document.getElementById('export-markdown');
    const selectAllButton = document.getElementById('select-all');
    const deselectAllButton = document.getElementById('deselect-all');
    const loadingSpinner = document.getElementById('loading-spinner');
    const errorMessage = document.getElementById('error-message');

    let selectedMessages = new Set();
    let allMessages = [];

    function showError(message) {
        errorMessage.textContent = message;
        errorMessage.classList.remove('hidden');
        setTimeout(() => {
            errorMessage.classList.add('hidden');
        }, 5000);
    }

    function createMessageElement(message) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${message.type} p-4 rounded-lg mb-4 border`;
        messageDiv.dataset.messageId = message.id;

        // Handle RTL and direction
        if (message.styles.direction === 'rtl') {
            messageDiv.dir = 'rtl';
            messageDiv.style.unicodeBidi = message.styles.unicodeBidi;
        }

        const header = document.createElement('div');
        header.className = 'flex items-center justify-between mb-2';

        const roleLabel = document.createElement('span');
        roleLabel.className = 'font-semibold';
        roleLabel.textContent = message.type === 'user' ? 'You' : 'Assistant';
        header.appendChild(roleLabel);

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'h-5 w-5';
        checkbox.checked = selectedMessages.has(message.id);
        checkbox.addEventListener('change', () => {
            if (checkbox.checked) {
                selectedMessages.add(message.id);
            } else {
                selectedMessages.delete(message.id);
            }
            updateExportButtons();
        });
        header.appendChild(checkbox);
        messageDiv.appendChild(header);

        const content = document.createElement('div');
        content.className = 'message-content mt-2';

        message.processedContent.forEach(part => {
            const element = document.createElement('div');
            element.className = 'mb-2';
            if (part.type === 'bullet') {
                element.style.paddingInlineStart = part.paddingLeft;
                element.innerHTML = `• ${part.content}`;
            } else {
                element.style.paddingInlineStart = part.paddingLeft;
                element.innerHTML = part.content;
            }
            content.appendChild(element);
        });

        messageDiv.appendChild(content);
        return messageDiv;
    }

    function updateExportButtons() {
        const hasSelection = selectedMessages.size > 0;
        exportPdfButton.disabled = !hasSelection;
        exportMarkdownButton.disabled = !hasSelection;
    }

    function toggleSelection(select) {
        if (select) {
            allMessages.forEach(msg => selectedMessages.add(msg.id));
        } else {
            selectedMessages.clear();
        }

        // Update checkboxes
        document.querySelectorAll('input[type="checkbox"]').forEach(cb => {
            cb.checked = select;
        });

        updateExportButtons();
    }

    function loadMessages() {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (!tabs[0]?.url?.includes('notebooklm.google.com')) {
                showError('Please open NotebookLM to use this extension');
                return;
            }

            messageContainer.innerHTML = '';
            loadingSpinner.classList.remove('hidden');

            chrome.tabs.sendMessage(tabs[0].id, { action: 'getMessages' }, (response) => {
                loadingSpinner.classList.add('hidden');

                if (!response || !response.messages) {
                    showError('Failed to load messages. Please refresh the page.');
                    return;
                }

                allMessages = response.messages;
                allMessages.forEach(message => {
                    const messageElement = createMessageElement(message);
                    messageContainer.appendChild(messageElement);
                });
                updateExportButtons();
            });
        });
    }

    function getFilename(extension) {
        const date = new Date().toISOString().split('T')[0];
        return `notebooklm-export-${date}.${extension}`;
    }

    function generateMarkdown() {
        const selectedContent = allMessages
            .filter(msg => selectedMessages.has(msg.id));

        let markdown = '';

        selectedContent.forEach(msg => {
            const role = msg.type === 'user' ? 'You' : 'Assistant';
            markdown += `### ${role}\n\n`;

            msg.processedContent.forEach(part => {
                let content = part.content;

                // Convert HTML formatting back to Markdown
                content = content
                    .replace(/<strong>(.*?)<\/strong>/g, '**$1**')
                    .replace(/<em>(.*?)<\/em>/g, '*$1*')
                    .replace(/<code>(.*?)<\/code>/g, '`$1`');

                if (part.type === 'bullet') {
                    markdown += `- ${content}\n`;
                } else {
                    markdown += `${content}\n\n`;
                }
            });
            markdown += '\n---\n\n';
        });

        const blob = new Blob([markdown], { type: 'text/markdown' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = getFilename('md');
        a.click();
        URL.revokeObjectURL(url);
    }

    async function generatePDF() {
        const selectedContent = allMessages
            .filter(msg => selectedMessages.has(msg.id))
            .map(msg => {
                const wrapper = document.createElement('div');
                wrapper.className = 'pdf-message';
                wrapper.style.margin = '20px 0';
                wrapper.style.padding = '20px';
                wrapper.style.borderRadius = '8px';
                wrapper.style.border = '1px solid #e5e7eb';

                // Apply RTL if needed
                if (msg.styles.direction === 'rtl') {
                    wrapper.dir = 'rtl';
                    wrapper.style.unicodeBidi = msg.styles.unicodeBidi;
                }

                const title = document.createElement('div');
                title.style.fontWeight = 'bold';
                title.style.marginBottom = '10px';
                title.textContent = msg.type === 'user' ? 'You' : 'Assistant';
                wrapper.appendChild(title);

                const content = document.createElement('div');
                msg.processedContent.forEach(part => {
                    const element = document.createElement('div');
                    element.style.marginBottom = '10px';
                    if (part.type === 'bullet') {
                        element.style.paddingInlineStart = part.paddingLeft;
                        element.innerHTML = `• ${part.content}`;
                    } else {
                        element.style.paddingInlineStart = part.paddingLeft;
                        element.innerHTML = part.content;
                    }
                    content.appendChild(element);
                });
                wrapper.appendChild(content);
                return wrapper;
            });

        const container = document.createElement('div');
        container.style.padding = '20px';
        selectedContent.forEach(element => container.appendChild(element));

        const opt = {
            margin: 10,
            filename: getFilename('pdf'),
            html2canvas: { scale: 2 },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };

        try {
            loadingSpinner.classList.remove('hidden');
            await html2pdf().set(opt).from(container).save();
            loadingSpinner.classList.add('hidden');
        } catch (error) {
            loadingSpinner.classList.add('hidden');
            showError('Failed to generate PDF. Please try again.');
            console.error('PDF generation error:', error);
        }
    }

    exportPdfButton.addEventListener('click', generatePDF);
    exportMarkdownButton.addEventListener('click', generateMarkdown);
    selectAllButton.addEventListener('click', () => toggleSelection(true));
    deselectAllButton.addEventListener('click', () => toggleSelection(false));
    loadMessages();

    // Listen for message updates
    chrome.runtime.onMessage.addListener((request) => {
        if (request.action === 'messagesUpdated') {
            allMessages = request.messages;
            messageContainer.innerHTML = '';
            allMessages.forEach(message => {
                const messageElement = createMessageElement(message);
                messageContainer.appendChild(messageElement);
            });
            updateExportButtons();
        }
    });
});
