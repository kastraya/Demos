# Automation & AI demos

Interactive demos of automation and AI work for small businesses. Each one runs in the browser with fictional data, so clients can try the features before a call. The production versions connect to real Google Sheets, Gmail, WordPress, Excel and AI APIs.

**Open `index.html`** for the gallery, or host the folder with GitHub Pages.

| Demo | What it shows |
|---|---|
| [AI Sales Assistant](sales-assistant/) | Google Sheet of prospects → follow-up rules → AI-written personalised emails → approve / edit / reject → send → sheet updates itself |
| [Assessments & Personalised Reports](assessment-reports/) | Questionnaire (rating, multiple choice, situational, open text) → weighted section scores and an overall index → AI analysis and 30-day plan → printable PDF → moderated, anonymised knowledge base |
| [Product Costing & Pricing](product-costing/) | Factory price sheets (including messy ones and your own CSV) → landed cost with freight, duty, tariffs and fees → gross-margin prices and a 20/25/30/35% ladder → what-ifs in plain English → internal and customer-safe exports |
| [Claude Code Setup Audit](claude-code-audit/) | Paste CLAUDE.md, settings.json and .mcp.json → prioritised findings (leaked tokens, risky permissions, broken hooks) → clean reference setup, plus a product-listing guard hook |
| [Landing Page + Lead Automation](lead-form-landing/) | Responsive landing page → lead form with spam protection → Google Sheet row and email alert → duplicate protection and retry when Google is down |

## Notes

- No build step and no external libraries: plain HTML, CSS and JavaScript.
- Nothing is sent anywhere; all "sending", "saving" and "AI writing" is simulated in the page.
- All names, companies, prices, tariffs and tokens are fictional.

## Publish with GitHub Pages

Settings → Pages → Source: "Deploy from a branch" → Branch: `main`, folder `/ (root)`. The gallery is then at `https://<user>.github.io/<repo>/`. GitHub Pages on a private repository needs a paid plan, so make the repository public first (on the free plan).
