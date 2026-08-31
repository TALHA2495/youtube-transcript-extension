document.addEventListener('DOMContentLoaded', function() {
  const transcriptTextarea = document.getElementById('transcript');
  const copyBtn = document.getElementById('copyBtn');
  const refreshBtn = document.getElementById('refreshBtn');
  const statusDiv = document.getElementById('status');

  // Function to update status
  function updateStatus(message, type = 'info') {
    statusDiv.textContent = message;
    statusDiv.className = `status ${type}`;
  }

  // Function to get current active tab
  async function getCurrentTab() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return tab;
  }

  // Function to extract transcript
  async function extractTranscript() {
    try {
      updateStatus('Extracting transcript...', 'loading');
      transcriptTextarea.value = '';
      copyBtn.disabled = true;

      const tab = await getCurrentTab();
      
      if (!tab.url.includes('youtube.com/watch')) {
        updateStatus('Please navigate to a YouTube video', 'error');
        return;
      }

      // Inject content script and get transcript
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        function: extractTranscriptFromPage
      });

      const transcript = results && results[0] ? results[0].result : null;
      if (transcript) {
        transcriptTextarea.value = transcript;
        updateStatus('Transcript extracted successfully!', 'success');
        copyBtn.disabled = false;
      } else {
        updateStatus('No transcript available for this video', 'error');
      }
    } catch (error) {
      console.error('Error:', error);
      updateStatus('Error extracting transcript', 'error');
    }
  }

  // Copy transcript to clipboard
  copyBtn.addEventListener('click', async function() {
    try {
      await navigator.clipboard.writeText(transcriptTextarea.value);
      updateStatus('Copied to clipboard!', 'success');
      setTimeout(() => {
        if (transcriptTextarea.value) {
          updateStatus('Transcript extracted successfully!', 'success');
        }
      }, 2000);
    } catch (err) {
      updateStatus('Failed to copy transcript', 'error');
    }
  });

  // Refresh transcript
  refreshBtn.addEventListener('click', extractTranscript);

  // Initial transcript extraction
  extractTranscript();
});

// This function gets injected into the YouTube page
function extractTranscriptFromPage() {
  return new Promise((resolve) => {
    // Method 1: Try to find and click the transcript button
    function openTranscriptPanel() {
      const buttons = document.querySelectorAll('button');
      for (let button of buttons) {
        if (button.textContent.includes('Show transcript') ||
            button.textContent.includes('Transcript') ||
            button.ariaLabel && button.ariaLabel.includes('transcript')) {
          button.click();
          return true;
        }
      }
      // Try alternative selectors for transcript button
      const transcriptBtn = document.querySelector('[aria-label*="transcript" i], [data-tooltip*="transcript" i]');
      if (transcriptBtn) {
        transcriptBtn.click();
        return true;
      }
      return false;
    }

    // Method 2: Extract from YouTube's internal data
    function extractFromInternalData() {
      // Updated selectors for current YouTube UI
      const transcriptSegments = document.querySelectorAll('ytd-transcript-segment-renderer yt-formatted-string, #segments yt-formatted-string, .transcript-segment yt-formatted-string');
      if (transcriptSegments.length > 0) {
        const transcript = Array.from(transcriptSegments)
          .map(segment => segment.textContent.trim())
          .filter(text => text.length > 0)
          .join('\n');
        return transcript;
      }
      return null;
    }

    // Method 3: Try to access YouTube's internal API data
    function extractFromPlayerData() {
      try {
        const player = document.getElementById('movie_player');
        if (player && player.getVideoData) {
          const videoData = player.getVideoData();
          if (videoData && window.ytplayer && window.ytplayer.config) {
            const args = window.ytplayer.config.args;
            if (args && args.player_response) {
              const playerResponse = JSON.parse(args.player_response);
              const captions = playerResponse.captions;
              if (captions && captions.playerCaptionsTracklistRenderer) {
                const captionTracks = captions.playerCaptionsTracklistRenderer.captionTracks;
                if (captionTracks && captionTracks.length > 0) {
                  // For now, indicate availability - full processing would require fetching the caption URL
                  return "Transcript available (auto-generated or manual captions present)";
                }
              }
            }
          }
        }
      } catch (error) {
        console.error('Error accessing player data:', error);
      }
      return null;
    }

    // Execute extraction methods in order
    const panelOpened = openTranscriptPanel();

    // Wait for transcript panel to open and extract
    setTimeout(() => {
      let transcript = extractFromInternalData();

      if (!transcript) {
        transcript = extractFromPlayerData();
      }

      resolve(transcript || '');
    }, panelOpened ? 2000 : 500); // Longer wait if panel was opened
  });
}
