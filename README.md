# NotebookLM PDF Export

A Chrome and Firefox extension to export NotebookLM chat messages to PDF or Markdown with original formatting preserved.

## Features

-   **Export to PDF**: Generate clean, formatted PDFs of your chats.
-   **Export to Markdown**: Convert chats to Markdown for use in other tools.
-   **Select Messages**: Choose specific messages or export the entire conversation.
-   **Formatting Preserved**: Retains bold, italics, code blocks, and bullet points.
-   **RTL Support**: Handles Right-to-Left languages correctly.

## Installation

### Chrome / Edge / Brave

1.  Download or clone this repository.
2.  Open your browser and navigate to `chrome://extensions`.
3.  Enable **Developer mode** (top right).
4.  Click **Load unpacked**.
5.  Select the `extension` folder from this repository.

### Firefox

1.  Download or clone this repository.
2.  Open Firefox and navigate to `about:debugging#/runtime/this-firefox`.
3.  Click **Load Temporary Add-on...**.
4.  Select `manifest.firefox.json` inside the `extension` folder.

## Usage

1.  Open [NotebookLM](https://notebooklm.google.com/).
2.  Open a chat.
3.  Click the extension icon in the toolbar.
4.  Wait for messages to load.
5.  Select the messages you want to export (or click "Select All").
6.  Click **Export PDF** or **Export MD**.

## License

MIT
