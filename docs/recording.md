# Recording the tower

The city's radio tower speaks in your voice. Every line works as a caption already, so record as many as you like, in any order.

1. Read the script below as you would say it to someone. A phone in a quiet room is fine. Leave no long silence at either end.
2. Turn it into a small mono MP3 with the file name shown:

   ```bash
   mkdir -p public/tower
   ffmpeg -i my-recording.m4a -ac 1 -ar 44100 -af loudnorm=I=-16:TP=-1.5 -c:a libmp3lame -b:a 48k -map_metadata -1 public/tower/who.mp3
   ```

3. Run `npm run build`. The build finds the file by its name. Keep `-b:a 48k`: the captions are timed from the file's size.

The words live in `content/tower.ts`. If you say something different, change them there and here too, so the caption matches your voice.

## Broadcasts, 10 to 20 seconds each

**`who.mp3`** Who are you?

> I'm Adi, an AI engineer in Ahmedabad. I build agents you can talk to: they listen, work out what to do next, and then do it. At Slaab I built and ran agents on WhatsApp, Telegram, web chat and phone.

**`interviewiq.mp3`** What is InterviewIQ?

> InterviewIQ is a voice interviewer. You pick a role and a difficulty, then have a real spoken interview. It probes your answers, tests your claims, and ends with a scored report and your full transcript. It's live, so you can try it.

**`nexstate.mp3`** What is NexState?

> NexState is a furnished rentals platform for India that I built alone. You walk through a 3D villa, search in plain English, and book with a price worked out on the server. Staff run the listings and bookings from their own admin app.

**`vaanidesk.mp3`** What is VaaniDesk?

> VaaniDesk is an AI phone receptionist for small businesses. It answers in Gujarati, Hindi or English, and books the appointment. The model can only propose a slot. Code reads it back, waits for a yes, and only then saves it.

**`voice-pipeline.mp3`** How does your voice pipeline work?

> Your voice streams in, and speech to text runs live. Turn detection decides when you've finished, so a thinking pause doesn't count. The plan lives in code, the model writes the reply, and it's spoken back sentence by sentence.

**`hardest-bug.mp3`** What was the hardest bug?

> One that hid well was in this city. The answer card in the lab redrew its text on every frame, on screen or not. At Contact that was half of each frame's time. My benchmark only timed the drawing, so it couldn't see it.

**`free-tiers.mp3`** Why free tiers?

> On purpose. When every token and every second of compute is rationed, you stop prompting and start engineering. InterviewIQ gets about eight thousand tokens a minute per model, so it trims the history and switches to a second model at the limit.

**`policydrift.mp3`** What is PolicyDrift about?

> It's an assistant for Indian government schemes. You ask in English, Hindi or Gujarati, and pick a date. It shows which version of the rule it used, cites the official source, and warns you when a figure needs checking.

**`looking-for.mp3`** What are you looking for?

> An AI engineering role. I like the problems where language models meet the real world, like turn-taking in a live conversation. I'm in Ahmedabad, open to remote, and I can join immediately. If that fits, email me.

**`this-city.mp3`** How was this city built?

> It's 3D, drawn in code, and it runs in your browser. Every project gets its own district. When you ask the city for something, it matches your words against a fixed list. There's no AI model behind it.

## Short replies, a few seconds at most

| File | Say |
|---|---|
| `to-hero.mp3` | Flying you to the skyline. |
| `to-about.mp3` | Flying you to HQ. |
| `to-pipeline.mp3` | Flying you to Transit. |
| `to-contact.mp3` | Flying you to the edge of the city. |
| `to-studio.mp3` | Flying you to the Studio. |
| `to-estate.mp3` | Flying you to the Estate. |
| `to-lab.mp3` | Flying you to the Lab. |
| `to-exchange.mp3` | Flying you to the Call Exchange. |
| `to-park.mp3` | Flying you to the Miniature Park. |
| `villa.mp3` | Lifting the roof. Look inside. |
| `shut.mp3` | The villa's roof is back on. |
| `wave.mp3` | Adi waves back. |
| `ask.mp3` | Alex has a question for you. |
| `call.mp3` | The clinic's phone is ringing. VaaniDesk picks up. |
| `book.mp3` | Trying the villa's dates. Ask twice and the second booking is refused. |
| `asof.mp3` | Asking about another date. The rule's answer changes with it. |
| `rebuild.mp3` | Building the model again, block by block, in the order the city did. |
| `stopped.mp3` | The flight was stopped, so I left it there. |
| `unknown.mp3` | I can't do that one yet. Try one of these. |
