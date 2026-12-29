# Sources and licences

| What | Source | Licence | How it is used |
|---|---|---|---|
| Word forms, gender, participles, conjugations, pronunciation | Wiktionary, extracted by [Kaikki.org](https://kaikki.org/dictionary/Italian/) | CC BY-SA 4.0 / GFDL | Every inflected form in `docs/content/words.json`. Stress marks inside words are removed, as in normal Italian spelling. |
| Example sentences and translations | [Tatoeba](https://tatoeba.org) contributors | CC BY 2.0 FR | 2,446 of the 3,137 word examples, each read before use. In 248 of them the subject pronoun was dropped, as Italian normally does (*Io ho paura* became *Ho paura*). Each entry keeps its number: `tatoeba:3006253` is https://tatoeba.org/sentences/show/3006253 |
| Second example sentences and translations | [Tatoeba](https://tatoeba.org) contributors | CC BY 2.0 FR | 2,550 sentences in `docs/content/examples.json`, one each for 2,550 words. The number after each is its Tatoeba number. |
| Word frequency | [FrequencyWords](https://github.com/hermitdave/FrequencyWords) by Hermit Dave, from OpenSubtitles 2018 | CC BY-SA 4.0 (content) | `rank`, which helps decide what comes up first |
| Scheduling | [ts-fsrs 6.0.1](https://github.com/open-spaced-repetition/ts-fsrs), FSRS-6 | MIT | `docs/vendor/ts-fsrs.umd.js`, unmodified |

Used only to check the data, not included in the app:

| What | Licence | Use |
|---|---|---|
| [UniMorph Italian](https://github.com/unimorph/ita) | CC BY-SA 3.0 | Verb forms. Partly derived from Wiktionary, so not fully independent. |
| [Morph-it! 0.48](https://docs.sslmit.unibo.it/doku.php?id=resources:morph-it) (Zanchetta and Baroni) | CC BY-SA 2.0 and LGPL | Independent check of verbs, plurals, genders and adjectives |
| [MultiWordNet](http://multiwordnet.fbk.eu/) and [ItalWordNet](http://datahub.io/dataset/iwn/), through the [Open Multilingual Wordnet](https://github.com/omwn/omw-data) | CC BY 3.0, ODC-BY 1.0 | Independent check of English meanings |

## Written for this app, not from a dataset
- English meanings (short versions, checked against Wiktionary's), CEFR levels, topics, usage notes, false friends, confusable pairs, and which auxiliary and preposition each verb takes.
- All 65 grammar topics with their 703 exercises, and all 463 phrases. They were written by Claude, an AI model, and no native speaker has reviewed them.
- The 14 conversations, with their wrong replies and explanations, in `docs/content/talks.json`. Written by Claude and not reviewed by a native speaker.
- Which other tenses also work in each verb sentence (`pipeline/curated/also.txt`). Judged by Claude, not a native speaker.
- The rules and mix-up explanations in `docs/content/rules.json`. Also written by Claude and not reviewed by a native speaker.
- 1,406 of the 1,855 practice sentences in `docs/content/context.json` (1,403 of 1,755 for verbs, 3 of 100 for words), marked `"src":"app"`. Written by Claude and not reviewed by a native speaker. The other 449 are from Tatoeba.
- 691 of the 3,137 example sentences in `docs/content/words.json`, marked `"src":"app"`, where Tatoeba had nothing suitable. Written by Claude and not reviewed by a native speaker.

## Considered and not used
- **[KELLY Italian list](https://ssharoff.github.io/kelly/)**, which has CEFR levels. Its licence (CC BY-NC-SA 2.0) bans commercial use and can't be mixed with ShareAlike data from Wiktionary. The CEFR levels here are therefore judgements, not from an official list.

The combined word data is shared under CC BY-SA 4.0. Fonts (Bodoni 72, Avenir Next) come with iOS and are not bundled.
- The 12 texts with missing verbs in `docs/content/texts.json` and the readings in `readings.json` were written for this app by Claude.
