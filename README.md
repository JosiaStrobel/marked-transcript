# Marked Transcript

Record voice notes, correct the transcript with your own word list and jump from text to audio with time markers. Transcribes online via Mistral, Groq or a custom endpoint.

Works on desktop and mobile, touch and pen friendly. Tested on Linux and Android; iOS, iPadOS, macOS and Windows should work but are untested. Bug reports and feature requests are always welcome: please open an [issue](https://github.com/JosiaStrobel/marked-transcript/issues).

![Review window: player, provider buttons, transcript with jump markers, audio options and insert buttons](docs/images/review.png)

<img src="docs/images/review-phone.jpg" width="280" alt="The same review window on a phone, with segment boundaries in the transcript">

## Features

- **Record and review.** Start a recording from the ribbon or the command palette. When you stop, a review window opens: listen to the audio, transcribe it, edit the text, then insert it at the cursor, into a new note, or copy it.
- **Online transcription.** One button per configured provider: Mistral (Voxtral Mini), Groq (Whisper large v3 turbo) or any OpenAI-compatible endpoint. You choose the provider for each recording.
- **Your own word list.** A plain note holds corrections for names and terms (`- heard -> written`). They are applied after each transcription and can be sent to the provider as spelling hints. Replaced words are highlighted; hover or tap one to see what the model actually heard. Terms from the list that the model already got right are underlined. "Add corrections to the replacement list" collects your manual fixes in one step.
- **Jump markers.** Split the transcript into paragraphs, each starting with a link such as `[[Recording.m4a#t=1:23|1:23]]`. Clicking a marker plays the embedded audio from that point; the ▶ button next to it plays without scrolling. Split automatically, at every segment, by length (30 s – 5 min), or place a marker at the cursor.
- **Existing audio files.** Transcribe any audio file in the vault from the file menu, with the command "Transcribe audio file", or with "Transcribe here" on an embedded audio player.
- **Thought dump.** Append a quick thought as a timestamped callout to one note, to sort later.
- **Audio folders by note folder.** Recordings for notes in a given folder can go to their own audio folder.

![Note with an embedded recording and jump markers](docs/images/markers.png)

## Network use and privacy

This plugin sends audio to an online service for transcription. Nothing is sent until you press a provider button in the review window.

- **What is sent:** the audio of the recording or file, the language setting, and (if "Send terms to the provider" is on) the names and terms from your replacement list.
- **Where it goes:** to the provider you pick: [Mistral](https://mistral.ai), [Groq](https://groq.com), or the custom endpoint you configure. Their terms and privacy policies apply.
- **Accounts:** each provider needs an account and an API key. Mistral requires an active plan (for example pay-as-you-go); credit alone is not enough.
- **API keys** are stored in Obsidian's keychain on each device, not in the vault and not in `data.json`.
- **Vault access:** the plugin lists vault files only to find audio files and folders (for "Transcribe audio file" and folder suggestions); it reads and writes only the notes and audio files you work with.
- **Clipboard:** only written when you press the copy button in the review window.
- No telemetry; no other network access.

Recording, the word list, markers and the thought dump work without a provider.

## Getting started

1. Install and enable the plugin.
2. Open **Settings → Marked Transcript → Online transcription** and add an API key for at least one provider ("Create a key" links to the provider's console). On other devices, add the key under the same name.
3. Set **Language** to the spoken language (for example `en`), or leave it empty for automatic detection.
4. Click the microphone in the ribbon (or run "Start/stop recording"), speak, and click again to stop.
5. In the review window, press the provider button, check the text, and insert it.

## Replacement list

The replacement list is a normal note (default `Voice Notes/Replacements.md`). Only list items are read; headings and other text are ignored.

| Line | Meaning |
|---|---|
| `- Siobhan` | Term only: sent to the provider as a spelling hint |
| `- shivaun -> Siobhan` | Replaces "shivaun" with "Siobhan"; "Siobhan" is also sent as a term |
| `- um ->` | Deletes the word (filler words) |

Arrows `->`, `→` and `=` all work. Only whole words are replaced; the case of the first letter is kept. Rules under a heading named `replace-only` are applied but not sent to the provider.

![Words replaced from the list are highlighted; hovering shows what was heard](docs/images/replacements.png)

![Dialog "Add to replacement list": a manual correction becomes a new rule](docs/images/word-list-dialog.png)

## Commands

| Command | Description |
|---|---|
| Start/stop recording | Start a recording, or stop it and open the review window |
| Cancel recording | Stop and discard the current recording |
| Transcribe audio file | Pick an audio file from the vault or the device |
| Insert audio marker | Insert a jump marker at the cursor for the current playback position (also as "Add jump marker" button on embedded players) |

## Settings

![Settings: providers and API keys](docs/images/settings.png)

- **Audio:** defaults for "Save audio" and "Link audio", "Split transcripts automatically", "Jump markers with a new paragraph", "Keyboard on tap (mobile)", audio folder and audio folders by note folder.
- **Language**, **Thought dump** (note and callout type), **Replacement list** and **Send terms to the provider**.
- **Online transcription:** API keys for Mistral and Groq.
- **Custom endpoint:** name, URL, model and optional API key.

## Mobile

On phones the review window sits at the top, above the on-screen keyboard. The keyboard button lets you place the cursor (for example for jump markers) without the keyboard popping up.

The screen stays on while recording. Do not lock the phone with the power button or switch to another app: the system then cuts off the microphone.

## For plugin developers

Other plugins can open the review window and receive the text through a small versioned API (`app.plugins.getPlugin('marked-transcript').api`, see `src/api.ts`).

## Development

```bash
npm install
npm run dev     # watch build
npm run build   # production build with type check
npm run lint
npm test
```

## License

[0BSD](LICENSE). Parts are adapted from [voice-scribe](https://github.com/mrrepac/voice-scribe) (MIT), see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
