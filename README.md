# Suno

Suno is a hackathon prototype for preparing pothole reports in India by typing or dictating.

## Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

   > **Windows PowerShell note:** If `npm` is blocked by execution policy, run `npm.cmd install` instead.

2. Start the local development server:

   ```bash
   npm run dev
   ```

   (Or `npm.cmd run dev` in PowerShell.)

3. Open the local URL shown in the terminal (by default `http://localhost:5173`).

## Try voice input

1. Run `npm.cmd run dev -- --port 5174` and open the localhost URL in desktop Chrome.
2. Choose **English (India)** or **Hindi** under **Speech language**. Use one language per recording.
3. Select the microphone beside the field you want to dictate into. On the first screen, the large microphone targets the last field you focused and starts on the issue field.
4. Allow microphone access when the browser asks. Speak a short phrase in the selected language, then let the browser finish or select **Stop** before changing fields. Suno adds the recognized words to the field, where you can edit them.

Speech recognition depends on your browser, device, and language availability. The browser may send audio to its speech service and require a network connection. Use localhost on the development computer or HTTPS on another device. If voice input is unavailable, microphone access is blocked, or the browser hears no words, you can still type. You can try dictation again after resolving a permission or connection issue.

## Try the report flow

1. Type or dictate the pothole description. Enter a location and select **Review report**, or leave it blank and select **Add location**.
2. At the location prompt, enter a nearby road, shop, bus stop, or landmark and select **Review report**.
3. Check both fields. Edit them here or select **Back to report details** to return to your draft.
4. Select **Create demo ticket** to see the reference number, creation time in IST, and status timeline.
5. Select **View demo tickets** and open a ticket to see its details. You can also **Start another report** from the confirmation screen. Tickets are stored in the same browser for this Suno URL when browser storage is available.

The status **Received — demo only** means Suno recorded the demo ticket. The report is not sent to a government department, and Suno cannot track repairs.
