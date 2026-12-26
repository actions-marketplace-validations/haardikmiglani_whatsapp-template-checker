# Rules

All 38 checks, with the Meta page that each one comes from. An **error** breaks a published rule. A **warning** needs a person to look. A **note** changes nothing about the result.

This file is written by `npm run docs`. Back to the [README](../README.md).

| Rule | Level | What it checks | Source |
| --- | --- | --- | --- |
| `NAME` | Error | Template name | [overview](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/overview) |
| `LANGUAGE` | Error | Language code | [overview](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/overview) |
| `CATEGORY` | Error | Category | [overview](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/overview) |
| `COMPONENT` | Error | Unknown or repeated part | [components](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components) |
| `BODY_MISSING` | Error | No body | [components](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components) |
| `BODY_LENGTH` | Error | Body too long | [components](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components) |
| `HEADER_LENGTH` | Error | Header too long | [components](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components) |
| `HEADER_FORMAT` | Error | Header type | [components](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components) |
| `HEADER_VARIABLES` | Error | Variables in the header | [components](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components) |
| `HEADER_MARKDOWN` | Error | Formatting marks in the header | [components](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components) |
| `FOOTER_LENGTH` | Error | Footer too long | [components](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components) |
| `VARIABLE_BRACES` | Error | Broken variable | [template-review](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-review) |
| `VARIABLE_NAME` | Error | Variable name | [template-review](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-review) |
| `VARIABLE_ORDER` | Error | Variable numbers | [template-review](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-review) |
| `VARIABLE_MIXED` | Error | Numbers and names mixed | [overview](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/overview) |
| `VARIABLE_EDGE` | Error | Variable at the start or end | [template-review](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-review) |
| `EXAMPLE_MISSING` | Error | No example value | [template-review](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-review) |
| `BUTTON_COUNT` | Error | Too many buttons | [components](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components) |
| `BUTTON_TEXT` | Error | Button label | [components](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components) |
| `BUTTON_ORDER` | Error | Button order | [components](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components) |
| `BUTTON_URL` | Error | Button link | [components](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components) |
| `BUTTON_PHONE` | Error | Button phone number | [components](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components) |
| `BUTTON_CODE` | Error | Copy-code button | [components](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components) |
| `CAROUSEL` | Error | Carousel cards | [media-card-carousel-templates](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/marketing-templates/media-card-carousel-templates) |
| `OFFER` | Error | Limited-time offer | [limited-time-offer-templates](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/marketing-templates/limited-time-offer-templates) |
| `AUTHENTICATION` | Error | Authentication template | [authentication-templates](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/authentication-templates/authentication-templates) |
| `DUPLICATE` | Error | Same text as another template | [template-review](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-review) |
| `FOOTER_VARIABLES` | Warning | Variables in the footer | [components](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components) |
| `VARIABLE_DENSITY` | Warning | Too many variables for the text | [template-review](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-review) |
| `SENSITIVE_DATA` | Warning | Asks for sensitive details | [template-review](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-review) |
| `THREAT` | Warning | Threatening wording | [template-review](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-review) |
| `LOOKS_MARKETING` | Warning | Reads like marketing | [template-categorization](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization) |
| `CATEGORY_UNSURE` | Warning | Could be utility or marketing | [template-categorization](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization) |
| `LOOKS_UNCLEAR` | Warning | Purpose is unclear | [template-categorization](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization) |
| `LOOKS_AUTHENTICATION` | Warning | Sends a one-time code | [template-categorization](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization) |
| `CATEGORY_NOT_CHECKED` | Note | Category wording not checked | [template-categorization](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization) |
| `LOOKS_UTILITY` | Note | Reads like utility | [template-categorization](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization) |
| `DESKTOP_HIDDEN` | Note | Not shown on WhatsApp desktop | [components](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components) |
