# Copy deck

The words and the links of the page. The intro is Gianluca's own and is used as
written. Everything marked **draft** was written for the page from the facts in
the brief and still needs his confirmation.

Typographic quotes and apostrophes (“ ” ’) may replace the straight ones. No
other character of the intro changes.

`tools/check.cjs` reads this file: the title and the description under Head,
every quoted line, table row and list item from the Intro to the Contact, and
every link.

## Head

- Title: `Gianluca Gabrielli – Security engineer at SUSE`
- Meta description: `Personal site of Gianluca Gabrielli, security engineer at SUSE, based in San Benedetto del Tronto, Italy.`
- Photo alt text: `Portrait of Gianluca Gabrielli`
- JSON-LD of type Person, with no `email` property: it would put the address
  in the source in one piece.

## Identity

- Name: `Gianluca Gabrielli`
- Role line: `Security engineer at SUSE` · `San Benedetto del Tronto, Italy`

## Intro (his own words, verbatim, in this order)

> Computer fanatic. The trait I love most about myself is curiosity. Thanks to this, from the age of eight I've experimented, first, and then studied everything I could about computer science. Its incredible complexity never stops giving us ever-growing opportunity to understand how computers work.

> It's obvious that I quickly became addicted to GNU/Linux and open source software: I felt, and still do feel, the need to know exactly what happens inside my –and maybe your– computer. A never-stop-learning attitude let me improve myself every day.

> My grandfather used to say: "If at the end of the day you realize that you've learned something new, even a simple thing that a day earlier you didn't know, then you didn't waste your day". Since he's gone, I've been trying to put that into practice and never let a day pass by without having expanded my knowledge. Hopefully, one day I'll turn into a man as great as he was.

## Career track (draft sentences)

| # | Period | Organisation | Role | One sentence |
| --- | --- | --- | --- | --- |
| 1 | May 2015 – Jan 2017 | National Research Council, Ancona | Software Engineer | I built Django applications for sensor data collected on ENI's offshore platforms, and administered the servers of the Ancona office. |
| 2 | Feb 2017 – Mar 2020 | Accenture, Prague | Forensic Investigator, Global Cyber Incident Response Team | I handled incidents inside Accenture's own environment end to end, and worked on forensics, threat hunting and red team operations. |
| 3 | Apr 2020 – Dec 2020 | SUSE, Prague | Cybersecurity Design & Engineering | I worked on the security of SUSE's infrastructure and of its build and release systems. |
| 4 | Jan 2021 – now | SUSE, Italy | Software Security Engineer, SUSE Security Team | I triage, analyze and patch vulnerabilities before they ship, harden packaging and defaults, audit build pipelines, and act as product owner for a team of developers building internal automation platforms. |

## Things I make (draft)

A dated list in the form of the credentials, newest year first and, within a
year, the larger work first: the year a thing
started and one sentence in the first person and the past tense. The closing
line is a habit, not a dated thing, so it has no year and no links.

- 2026 · I conceived Sentinel, an open-source platform for security-update management ([backend](https://github.com/vulnwatch/sentinel), [web UI](https://github.com/vulnwatch/sentinel-aura)), for the SUSE Security Team, and started building it alone with LLM coding agents, working spec-first inside an agent harness I designed.
- 2026 · I wrote [opencode-total-session-cost](https://www.npmjs.com/package/opencode-total-session-cost), a plugin for the OpenCode coding agent, to show the full cost of a session, sub-agents and background tasks included.
- 2021 · I wrote [secbox](https://github.com/StayPirate/secbox), an open-source containerized toolbox, to give the SUSE Security Team a ready-made setup for its daily work.
- I've also sent fixes upstream to open-source projects I use: RedBeat, KeePassXC, rss2email and SUSE's osc-tiny.

Sentinel is a row like the others. Nothing on the page says or implies that it
is finished, in production or still in development: no "now", "currently",
"still" or "soon". A sentence here says what a thing is, who it is for and how
it began, so it stays true when nobody edits the page.

## Credentials (draft)

- 2019 · [GIAC Certified Incident Handler (GCIH)](https://www.credly.com/badges/ac1af443-7234-426d-983b-642537c58651)
- 2018 · [GIAC Penetration Tester (GPEN)](https://www.credly.com/badges/d7cb9424-5395-4c30-81c9-15d90d4b497b)
- 2015 · BSc in Computer Science, University of Camerino. Thesis: [MITM Attack with Patching Binaries on the Fly by Adding Shellcodes](https://gianlu.ca/static/MITM_Attack_with_Patching_Binaries_on_the_Fly_by_Adding_Shellcodes.pdf)
- 2015 · CLUSIT "Innovating Information Security" thesis award
- 2014 · Second place with my team at the IISFA Cybercop competition, Genoa

Each certification links to its badge on Credly, with the name of the
certification as the link text and no word about validity.

## Community and talks (draft)

- I founded HackLab Ancona in 2016 and CameLUG, the Camerino Linux User Group, in 2013. I joined GLM, the Macerata Linux User Group, in 2012 and gave talks there. The talks I recorded at these groups are on [YouTube](https://www.youtube.com/channel/UCpw3UDtSzMLXupy-X76k0nA).
- Dec 2016 · "Intercept Inject Infect", my thesis research, University of Macerata ([flyer](https://gianlu.ca/static/European_Cyber_Security_Month.pdf), [video from GLM](https://www.youtube.com/watch?v=J1B863Mn1UE))
- Apr 2016 · Bitcoin internals, University of Macerata ([flyer](https://gianlu.ca/static/Cryptocurrency.pdf))
- Dec 2014 · How to write a shellcode and run it ([video](https://www.youtube.com/watch?v=eYSVnoTA-B0))
- Oct 2014 · OTR messaging, Linux Day at ITIS "A. Merloni", Fabriano ([slides](https://gianlu.ca/static/OTR.odp), [video](https://www.youtube.com/watch?v=mRxApokOMTo&t=178s))
- May 2014 · Tor hidden services, University of Camerino ([recording](https://www.youtube.com/watch?v=tTU45_wyReA), [TV report](https://www.youtube.com/watch?v=eOXp0BwMpQQ))
- Jan 2014 · How Tor works and what the deep web is, CameLUG, University of Camerino ([video](https://www.youtube.com/watch?v=uU2NoCGQBHc))

A talk is dated by the month it was given. For the two rows of January and
December 2014 only the day the recording was published is known (17 January and
22 December 2014). The three recordings whose day is known went up 1, 5 and 7
days after the event, but the channel also has batches published weeks or
months later, so each month is likely and not certain: the owner confirms or
corrects them. The May 2014 talk has two links, its recording and a regional TV
news report about it, and each link text says which it is.

## Off duty (as corrected by Gianluca, wording still draft)

> Off duty you'll find me 3D printing, repairing things at my workbench, flying drones, or playing [board games](https://boardgamegeek.com/profile/crazybyte/games).

## Contact

> Write to me at *the email address*, or find me on [LinkedIn](https://linkedin.com/in/gianlucagabrielli) and [GitHub](https://github.com/StayPirate).

The email address is the first part below, an at sign, and the second part,
with no space:

| Before the at sign | After the at sign |
| --- | --- |
| `gianluca.gabrielli` | `pm.me` |

It is never written in one piece in any file of this repository: `README.md`,
"Email address", says why and how the page writes it. The contact section shows
the sentence above and nothing else.

## Links

The links of the page are the links written in this file, each once, plus the
link that opens the mail program, which the page's script makes in the browser.

Four of them are files of the old site and must be kept at cutover, at the same
addresses: `static/MITM_Attack_with_Patching_Binaries_on_the_Fly_by_Adding_Shellcodes.pdf`
and, next to it, `static/OTR.odp` and the two flyers,
`static/European_Cyber_Security_Month.pdf` and `static/Cryptocurrency.pdf`.

The video linked from the December 2016 row is the same talk given earlier at
GLM (published in May 2015), not a recording of the Macerata conference: its
link text says so.

On paper a link cannot be followed, so the print style sheet lists the
addresses once, under the contact sentence, each after a label: LinkedIn;
GitHub; Sentinel backend; Sentinel web UI; OpenCode plugin; secbox; GCIH;
GPEN; Thesis; YouTube channel; Thesis talk, flyer; Thesis talk, video from
GLM; Bitcoin talk, flyer; Shellcode talk, video; OTR talk, slides; OTR
talk, video; Tor talk, recording; Tor talk, TV report; Tor and deep web talk,
video; Board games.

## Never on the page

Phone number, Telegram, vCard, crypto addresses, PGP or SSH keys, OMEMO, Ring,
Comodo, Keybase, the earlier email addresses, any number or claim not in this
file. The current address only in the split form described under Contact.
No `#secure` view until current channels are supplied.
