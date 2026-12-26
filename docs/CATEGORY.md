# How the category is estimated

Meta decides the category of a template from its text. A utility template has to be about something specific the customer did or asked for, and may not promote anything. [Meta's page](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization/) has the definition.

The checker estimates that decision on your device, in three steps.

1. **A small word model.** Words and pairs of words point to marketing ("our", "enjoy", "your next") or to utility ("has been", "reminder", "received"). `src/weights.ts` holds about 1,800 of them. Variables count as variables, because a reviewer does not see what you will send.
2. **Meta's documented examples.** A discount, an offer, a push to buy, a cart reminder, a sales pitch or a request to start a conversation raises the result to at least 85%. Service changes, opt-ins and safety notices lower it.
3. **Clarity.** When the fixed words say nothing without the variables, the result is at least 75%, because Meta counts unclear text as marketing.

Below 30% the template passes. From 30% to 74% the report says that it could go either way. From 75% it says that Meta will probably file it as marketing.

## How it was made and measured

The weights come from about 1,450 English templates in public GitHub repositories and the 64 examples on Meta's page. Labels that contradict Meta's definition were corrected by hand. A word is kept only when it appears in at least four repositories, so the list has common words and no text of a template.

Two samples from repositories that were not used for the weights were labelled by hand with Meta's definition, without looking at the author's category. The first one helped to set the limits above. The second one was used only for this result:

| 156 unseen templates | Says marketing | Could go either way | Passes |
| --- | --- | --- | --- |
| 70 marketing | 56 | 11 | 3 |
| 86 utility | 5 | 8 | 73 |

Its most common mistake is a request for feedback after a purchase. Meta counts that as utility, and the checker often warns.

## What it cannot do

- These labels follow Meta's written definition. They are not decisions by Meta, which can change its mind about an approved template.
- It reads English only. For other languages the report says that the wording was not checked.
- Meta may use the template name, the examples and the history of the account. The checker does not.

The only certain answer is Meta's own. The [WhatsApp tester](https://www.haardik.in/tools/whatsapp-api-tester) submits a template to your own account and shows the category that Meta gives it.
