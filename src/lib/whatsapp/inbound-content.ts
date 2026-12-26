import { isUnsupportedMessage, UNSUPPORTED_MESSAGE_TEXT } from './unsupported';

/** Values allowed by the messages.content_type check constraint. */
export type InboundContentType = 'text' | 'image' | 'video' | 'audio' | 'document' | 'location';

interface MediaPart {
  id?: string;
  caption?: string;
  filename?: string;
}

export interface InboundMessageLike {
  type?: string;
  text?: { body: string };
  image?: MediaPart;
  video?: MediaPart;
  audio?: MediaPart;
  document?: MediaPart;
  sticker?: MediaPart;
  location?: { latitude: number; longitude: number; name?: string; address?: string };
  reaction?: { emoji?: string };
  button?: { text?: string };
}

export interface InboundContent {
  contentType: InboundContentType;
  /** Shown in the chat bubble and saved as content_text. */
  text: string;
  /** Proxy URL for the file; the browser never sees Meta's token. */
  mediaUrl: string | null;
  /** One-line summary for the chat list and team alerts. Never blank. */
  preview: string;
  /** Only what the customer typed or tapped, for automations. */
  typedText: string;
}

const MEDIA = {
  image: { contentType: 'image', label: '📷 Photo' },
  sticker: { contentType: 'image', label: 'Sticker' },
  video: { contentType: 'video', label: '🎥 Video' },
  audio: { contentType: 'audio', label: '🎤 Voice message' },
  document: { contentType: 'document', label: '📄 Document' },
} as const;

export function describeInbound(message: InboundMessageLike, interactiveText = ''): InboundContent {
  const plain = (text: string, typedText = ''): InboundContent => ({
    contentType: 'text',
    text,
    mediaUrl: null,
    preview: text,
    typedText,
  });

  if (isUnsupportedMessage(message)) return plain(UNSUPPORTED_MESSAGE_TEXT);

  for (const key of Object.keys(MEDIA) as Array<keyof typeof MEDIA>) {
    const part = message[key];
    if (!part) continue;
    const { contentType, label } = MEDIA[key];
    const caption = part.caption?.trim() ?? '';
    const filename = key === 'document' ? part.filename?.trim() ?? '' : '';
    // Meta may repeat the file name as the caption.
    const text = [filename, caption === filename ? '' : caption].filter(Boolean).join(' · ');
    return {
      contentType,
      text,
      mediaUrl: part.id ? `/api/whatsapp/media/${encodeURIComponent(part.id)}` : null,
      preview: text ? `${label}: ${text}` : label,
      typedText: caption === filename ? '' : caption,
    };
  }

  if (message.location) {
    const { name, address, latitude, longitude } = message.location;
    const text = [name, address].filter(Boolean).join(', ') || `${latitude}, ${longitude}`;
    return { contentType: 'location', text, mediaUrl: null, preview: `📍 Location: ${text}`, typedText: '' };
  }

  if (message.type === 'reaction') {
    return plain(message.reaction?.emoji ? `Reacted ${message.reaction.emoji}` : 'Removed a reaction');
  }

  const typed = message.text?.body || message.button?.text || interactiveText;
  if (typed) return plain(typed, typed);
  return plain(message.type ? `[${message.type} message]` : UNSUPPORTED_MESSAGE_TEXT);
}
