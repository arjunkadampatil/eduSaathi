/**
 * driveUtils.js — Shared Google Drive link helpers.
 * Used by Resources.jsx and AdminDashboard.jsx.
 */

/**
 * Converts a Google Drive share link into a direct download link.
 * For non-Drive URLs, returns the URL unchanged.
 */
export function getDirectDownloadLink(url) {
  if (!url) return '';
  if (url.includes('drive.google.com')) {
    const fileIdMatch = url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/id=([a-zA-Z0-9_-]+)/);
    if (fileIdMatch && fileIdMatch[1]) {
      return `https://drive.google.com/uc?export=download&id=${fileIdMatch[1]}`;
    }
  }
  return url;
}

/**
 * Handles a download click event.
 * For Drive links, prevents default and triggers a programmatic download.
 * For other links, allows the browser to handle it normally.
 */
export function handleDownload(e, url, filename) {
  if (!url || !url.includes('drive.google.com')) return;
  e.preventDefault();
  const link = document.createElement('a');
  link.href = url;
  link.download = filename || 'resource';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => document.body.removeChild(link), 1000);
}
