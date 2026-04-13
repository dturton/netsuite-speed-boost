import type { MessageRequest, MessageResponse } from './types'

/**
 * Send a typed message from content script to service worker.
 * Returns the typed response.
 */
export function sendToBackground(message: MessageRequest): Promise<MessageResponse> {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response: MessageResponse) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message))
        return
      }
      resolve(response)
    })
  })
}
