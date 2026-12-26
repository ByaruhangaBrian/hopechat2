/**
 * WhatsApp delivers `type: "unsupported"` (error 131051) when it can't pass a
 * message's content on. There is nothing to read, so we label it in the inbox
 * and never auto-reply: these often come from bots probing business numbers.
 */
export const UNSUPPORTED_MESSAGE_TEXT = '[Unsupported message]';

export function isUnsupportedMessage(message: { type?: string | null }): boolean {
  return message.type === 'unsupported';
}
