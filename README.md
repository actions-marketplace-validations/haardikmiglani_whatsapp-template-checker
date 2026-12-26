<p align="center">
<a href="https://www.haardik.in/tools/whatsapp-template-checker"><img src="docs/hero.webp" width="100%" alt="WhatsApp Template Checker: a message template with red pen marks around a formatted header, a variable at the start, a skipped variable number and a line about a discount."></a>
</p>

# WhatsApp Template Checker

**Find out why Meta would reject a WhatsApp message template, before you submit it.** It checks variables, example values, lengths, buttons, headers and carousels against Meta's published rules, estimates whether Meta will file it as utility or marketing, and writes a repaired version. Every finding says how to fix it and links to the rule.

It works offline, has no dependencies and never asks for an access token.

**[Check a template in your browser](https://www.haardik.in/tools/whatsapp-template-checker)** · [Command line](#install) · [GitHub Action](#check-templates-in-a-pull-request) · [All rules](docs/RULES.md) · [Guide](https://www.haardik.in/guides/whatsapp-template-checker)

[![CI](https://github.com/haardikmiglani/whatsapp-template-checker/actions/workflows/ci.yml/badge.svg)](https://github.com/haardikmiglani/whatsapp-template-checker/actions/workflows/ci.yml) [![Node 18 or newer](https://img.shields.io/badge/node-18%2B-1b2436?labelColor=05070d)](#install) [![MCP server](https://img.shields.io/badge/MCP-server-1b2436?labelColor=05070d)](https://mcp.haardik.in/servers/whatsapp-template-checker) [![MIT license](https://img.shields.io/badge/license-MIT-1b2436?labelColor=05070d)](LICENSE)

## See it find a problem

```sh
npx github:haardikmiglani/whatsapp-template-checker order.json
```

This template looks fine at first sight:

```json
{
  "name": "Order Update",
  "language": "en_US",
  "category": "UTILITY",
  "header": "*Order update*",
  "body": "{{1}}, your order {{3}} has shipped. Get 20% off your next order.",
  "examples": { "1": "Asha" }
}
```

The checker disagrees:

```text
Order Update (en_US) in order.json
  Fix before you submit
  Chance that Meta files it as marketing: about 85%
  ✗ Name: “Order Update” has characters that Meta does not accept.
    Use lowercase letters, numbers and underscores, such as order_update.  [NAME]
  ✗ Body: Some variables have no example value.
    Add an example for every variable in "example.body_text". Use made-up details, never a real customer’s.  [EXAMPLE_MISSING]
  ✗ Body: The variables are {{1}}, {{3}}.
    Number them from {{1}} without gaps.  [VARIABLE_ORDER]
  ✗ Body: The body starts with a variable.
    Put some words before the first variable and after the last one.  [VARIABLE_EDGE]
  ✗ Header: The header has a formatting mark (*, _, ~ or `).
    Remove it. WhatsApp already shows the header in bold.  [HEADER_MARKDOWN]
  ! Category: Meta will probably file this as marketing. It has a discount.
    Say what happened to the customer’s own order, payment, account, booking or request, and leave out everything else. Or submit it as MARKETING.  [LOOKS_MARKETING]
  → Try this body: Hi {{1}}, your order {{2}} has shipped.
    Left out “Get 20% off your next order”.
    Added words before the first variable.
    Removed the formatting marks from the header.
    Changed the name to order_update.
    Numbered the variables from {{1}} without gaps.
    Added made-up examples.

1 template: 0 ready, 0 to check, 1 to fix
```

## What it checks

| Part | Examples of what it finds |
| --- | --- |
| **Variables** | A variable at the start or end, skipped numbers, `{{1}}` mixed with `{{name}}`, broken braces, too many variables for a short text |
| **Examples** | Missing example values for the body, the header or a link |
| **Lengths** | Body over 1,024 characters, header or footer over 60, button label over 25, link over 2,000 |
| **Buttons** | More than 10, more than two links or one phone number, quick replies mixed between other buttons, a variable in the middle of a link |
| **Category** | The chance that Meta files a utility template as marketing, and the sentence that decides it. [How it works](docs/CATEGORY.md) |
| **Wording** | A request for a full card or Aadhaar number, a line that reads as a threat |
| **Special formats** | Carousels, limited-time offers, copy-code buttons and one-time password templates |
| **Lists** | Two templates with the same text, also when they are in different files |

There are 38 rules. [docs/RULES.md](docs/RULES.md) lists each one with the Meta page it comes from. The rules were checked on 25 December 2026.

> [!NOTE]
> “No problems found” means that nothing breaks a published rule. A review by Meta still decides, and it can reject a template for reasons that no checker can see.

## Install

You need Node.js 18 or newer.

```sh
npm install --save-dev github:haardikmiglani/whatsapp-template-checker
npx whatsapp-template-checker templates/
```

It reads Meta's own format, a list of templates, the reply of `GET /{waba-id}/message_templates`, or the short form above. So you can check every template you already have:

```sh
curl -H "Authorization: Bearer $TOKEN" "https://graph.facebook.com/$VERSION/$WABA_ID/message_templates?limit=200" | npx whatsapp-template-checker -
```

| Option | What it does |
| --- | --- |
| `--json` | Prints the reports as JSON |
| `--github` | Prints GitHub Actions annotations |
| `--fail-on warning` | Also exits with 1 for warnings |
| `--rules` | Lists every check with its source |

Exit codes: 0 nothing to fix, 1 problems found, 2 the input could not be read.

### In your own code

```js
import { checkTemplates } from 'whatsapp-template-checker'

const [report] = checkTemplates(template)
if (report.verdict === 'fix') console.log(report.problems)
```

## Check templates in a pull request

Keep your templates as JSON in the repository, and this marks the ones that Meta could reject:

```yaml
name: WhatsApp templates
on: pull_request
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: haardikmiglani/whatsapp-template-checker@main
        with:
          path: templates
```

## Use it from Claude, ChatGPT, Cursor or VS Code

The hosted MCP server is `https://mcp.haardik.in/whatsapp-template-checker`. It needs no account or key.

```sh
claude mcp add --transport http whatsapp-template-checker https://mcp.haardik.in/whatsapp-template-checker
```

Other apps ask for the same address in their connector or MCP settings. The [server page](https://mcp.haardik.in/servers/whatsapp-template-checker) has the steps for each. Then ask:

> Check this WhatsApp template and fix what Meta could reject. Keep it as a utility template.

To run everything on your own computer, install the [skill](SKILL.md) instead:

```sh
git clone --depth 1 https://github.com/haardikmiglani/whatsapp-template-checker ~/.claude/skills/whatsapp-template-checker
```

The hosted server receives the template text and does not store it. The browser version, the command and the Action send nothing.

## Questions

**Why did Meta change my utility template to marketing?** Meta decides from the text. One line about an offer is enough, and so is a text that does not say what it is about. `Time-sensitive for {{1}}: {{2}} - reply here` is marketing, whatever you put in the variables. Name the customer's order, payment, account, booking or request in the fixed words, or submit the template as marketing.

**Why can a template not start with a variable?** Meta cannot judge a message that begins or ends with unknown text. Put a word such as “Hi” before it.

**Can this submit the template for me?** No, on purpose, so that it never needs a token. The [WhatsApp API tester](https://www.haardik.in/tools/whatsapp-api-tester) can do that from your own browser.

**Is this an official Meta tool?** No. WhatsApp and Meta are trademarks of Meta Platforms, Inc. This project is independent.

## More tools

- [WhatsApp Cloud API tester](https://www.haardik.in/tools/whatsapp-api-tester): build a template, submit it from your own account and send a test message
- [Payment Callback Rehearsal](https://github.com/haardikmiglani/payment-callback-rehearsal): signed test callbacks for Indian payment gateways
- [API Go-Live Planner](https://github.com/haardikmiglani/api-go-live-planner): find what partner documentation leaves out

All of them are on [haardik.in/tools](https://www.haardik.in/tools), free and without an account.

## Contributing

Bug reports and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first, and use made-up data in every example. Report a security problem to contact@haardik.in and not in an issue.

[MIT license](LICENSE). Made by [Haardik Miglani](https://www.haardik.in).
