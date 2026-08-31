// Background script for handling extension lifecycle
chrome.runtime.onInstalled.addListener(() => {
  console.log('YouTube Transcript Extractor installed');
});

// Listen for tab updates to handle YouTube navigation
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url.includes('youtube.com/watch')) {
    // Tab has finished loading a YouTube video
    console.log('YouTube video page loaded');
  }
});
