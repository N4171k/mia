# M.I.A. --- Implementation Task List

## Purpose

This task list identifies features and requirements from the M.I.A. PRDs
that are **not implemented, only partially implemented, or cannot be
verified from the attached `widget.js` code**.

> Scope: Frontend/widget code review only. Backend capabilities such as
> RAG, knowledge sources, API-side safety rules, analytics storage, and
> response generation cannot be confirmed from this widget file alone.

------------------------------------------------------------------------

## Priority 1 --- Core Parenting Assistant Features

### Parenting quick topics

-   [ ] Add **Infant Myths vs. Facts** as a quick-topic category.
-   [ ] Add **Basic Nutrition & Feeding** as a quick-topic category.
-   [ ] Add **Everyday Caretaking Tips** as a quick-topic category.
-   [ ] Keep **Products & Shopping** as a category.
-   [ ] Keep **Orders, Returns & Store Help** as a combined/support
    category where appropriate.

### Parenting-focused onboarding

-   [ ] Update the default greeting so M.I.A. is positioned as a
    **parenting + shopping assistant**, not only a store-support
    chatbot.
-   [ ] Update the input placeholder to mention parenting questions.
-   [ ] Update the widget's visible positioning/copy from "Product info
    & policies only" to the approved parenting-assistant scope.
-   [ ] Add a clear explanation that M.I.A. provides educational
    parenting guidance and is not a substitute for a pediatrician.

### Baby fact-checking

-   [ ] Implement/verify a dedicated **baby myth/fact-checking flow**.
-   [ ] Ensure parenting answers are grounded in the approved knowledge
    base.
-   [ ] Add clear source/verification behavior for fact-checking
    responses where required by the product design.

------------------------------------------------------------------------

## Priority 1 --- Medical Safety & Boundaries

### Medical disclaimer

-   [ ] Replace the current generic disclaimer with the final approved
    **educational-guide / not-a-pediatrician** disclaimer.
-   [ ] Make the disclaimer persistent and clearly visible in the chat
    experience.

### Medical query handling

-   [ ] Detect symptom-related questions.
-   [ ] Detect diagnosis requests.
-   [ ] Detect treatment/medication requests.
-   [ ] Automatically decline or safely redirect unsupported medical
    queries.
-   [ ] Provide an appropriate medical-safety response instead of
    attempting to answer diagnosis/treatment questions.
-   [ ] Define and implement the exact boundary between allowed
    parenting education and disallowed medical advice.
-   [ ] Add handling for high-risk infant-health questions that should
    be redirected to professional care.

> Note: The widget sends messages to `/api/mia/chat`, so some of this
> may already be implemented server-side. It cannot be verified from
> this frontend file.

------------------------------------------------------------------------

## Priority 1 --- Knowledge Base / RAG

-   [ ] Connect M.I.A. to the approved parenting knowledge base.
-   [ ] Add curated internal/company content as an approved knowledge
    source.
-   [ ] Add authoritative pediatric/health sources according to the
    PRD's approved-source policy.
-   [ ] Implement retrieval/grounding for parenting answers.
-   [ ] Add fact-checking/verification logic.
-   [ ] Add confidence handling for retrieved answers.
-   [ ] Define what happens when sufficient trusted information cannot
    be retrieved.
-   [ ] Prevent unsupported/generalized answers when the knowledge base
    does not provide sufficient evidence.
-   [ ] Define source attribution/citation behavior for knowledge-based
    responses if required by the final product design.

> These items are backend/system requirements and are not visible in
> `widget.js`.

------------------------------------------------------------------------

## Priority 2 --- Educational Product Discovery

-   [ ] Implement product recommendations that naturally follow
    parenting/educational answers.
-   [ ] Map relevant parenting topics to appropriate products.
-   [ ] Ensure product recommendations are contextually related to the
    user's question.
-   [ ] Distinguish educational guidance from promotional/product
    content.
-   [ ] Add structured product cards with product name, image, price
    and/or other approved product information if required.
-   [ ] Track product recommendation clicks for KPI measurement.
-   [ ] Verify that product links are generated from trusted
    store/product data rather than arbitrary URLs.

> Current code can turn detected product URLs into a generic "View
> Product" card, but it does not implement a full educational-to-product
> recommendation system.

------------------------------------------------------------------------

## Priority 2 --- Conversation & UX Improvements

### Topic behavior

-   [ ] Define topic-specific system behavior for each parenting
    category.
-   [ ] Ensure changing a topic changes the assistant's response scope,
    not only the input placeholder.
-   [ ] Preserve the selected topic correctly throughout the
    conversation where appropriate.
-   [ ] Add a clear topic-switching experience for the expanded category
    set.

### Conversation controls

-   [ ] Verify and improve conversation reset behavior.
-   [ ] Add any required "clear conversation" confirmation if product
    design requires it.
-   [ ] Define whether the selected topic should persist after reset.
-   [ ] Define behavior when the user closes the widget during an active
    request.

### Response experience

-   [ ] Add approved streaming/typing behavior if the final product
    requires visible token-by-token responses.
-   [ ] Add richer response states for fact-checking, knowledge
    retrieval, or safety handling if required.
-   [ ] Add a clear fallback when M.I.A. cannot answer a parenting
    question safely.

------------------------------------------------------------------------

## Priority 2 --- Feedback & Knowledge Improvement

-   [ ] Ensure feedback is linked to the specific assistant response on
    the backend.
-   [ ] Store enough metadata to identify the question/topic associated
    with feedback, subject to privacy requirements.
-   [ ] Use negative feedback to identify knowledge-base gaps.
-   [ ] Create reporting for helpful vs. unhelpful responses.
-   [ ] Add feedback analytics by topic.
-   [ ] Add a process for reviewing low-rated parenting answers.

> The widget currently submits rating, category and optional note to
> `/api/mia/feedback`, but the backend storage/analytics cannot be
> verified from this file.

------------------------------------------------------------------------

## Priority 2 --- Analytics & Business KPIs

Implement tracking/reporting for:

-   [ ] M.I.A. open rate / engagement rate.
-   [ ] Unique sessions using M.I.A.
-   [ ] Quick-topic engagement.
-   [ ] Parenting-topic engagement.
-   [ ] Helpful response percentage.
-   [ ] Unhelpful response percentage.
-   [ ] Product click-through rate.
-   [ ] Product recommendations generated.
-   [ ] Support deflection rate.
-   [ ] Retry/error rate.
-   [ ] Voice-input usage.
-   [ ] Most frequently asked parenting questions.
-   [ ] Most frequently failed/unanswered questions.
-   [ ] Knowledge-base gaps identified through user feedback.

------------------------------------------------------------------------

## Priority 3 --- Order & Customer Support Enhancements

The widget provides the Orders & Shipping and Returns & Refunds
categories, but deeper functionality should be verified/implemented:

-   [ ] Implement detailed order-status lookup if required.
-   [ ] Connect order questions to the customer's actual order
    information where permitted.
-   [ ] Implement personalized order guidance.
-   [ ] Add human support handoff for complex/manual cases.
-   [ ] Define escalation behavior when M.I.A. cannot resolve a support
    issue.
-   [ ] Provide appropriate support/contact actions during escalation.

> The PRD lists detailed order-status experiences and human support
> handoff as future enhancements, so these are not necessarily required
> for the current MVP.

------------------------------------------------------------------------

## Priority 3 --- Accessibility & UI Verification

The widget already contains several accessibility features, but verify
the following end-to-end:

-   [ ] Test keyboard navigation across all controls.
-   [ ] Test Escape-to-close behavior.
-   [ ] Test focus trapping inside the dialog.
-   [ ] Verify focus restoration after closing.
-   [ ] Verify accessible labels with a screen reader.
-   [ ] Verify status announcements for thinking/replying/error states.
-   [ ] Verify reduced-motion behavior.
-   [ ] Verify mobile touch usability.
-   [ ] Verify WCAG contrast for all text and controls.
-   [ ] Verify voice-input controls are accessible when available.

------------------------------------------------------------------------

## Priority 3 --- Voice Input

The widget already supports browser speech recognition, but the
following should be completed/verified:

-   [ ] Test supported browsers and devices.
-   [ ] Add a clear user-facing message when voice input is unavailable.
-   [ ] Add microphone permission-denied handling.
-   [ ] Add recognition failure messaging.
-   [ ] Add recording/listening state feedback.
-   [ ] Verify recognized text can be reviewed and edited before
    submission.
-   [ ] Verify locale configuration for supported languages.

------------------------------------------------------------------------

## Priority 3 --- Error & Reliability Handling

-   [ ] Add differentiated error states for network failure, backend
    failure, timeout and unavailable knowledge.
-   [ ] Add retry behavior for each applicable failure type.
-   [ ] Prevent duplicate message submission.
-   [ ] Handle stream interruption cleanly.
-   [ ] Handle backend refusal responses consistently.
-   [ ] Add timeout handling.
-   [ ] Add fallback behavior when the API is unavailable.
-   [ ] Add monitoring/logging on the backend for failures.

------------------------------------------------------------------------

## Priority 4 --- Localization & Future Enhancements

-   [ ] Add additional language support.
-   [ ] Localize quick topics.
-   [ ] Localize system messages, errors and disclaimers.
-   [ ] Localize voice-recognition settings.
-   [ ] Support business-specific configurable quick topics.
-   [ ] Add more advanced conversational actions.
-   [ ] Add more personalized product recommendations.
-   [ ] Add expanded customer-insight reporting.

------------------------------------------------------------------------

# Already Implemented in the Attached Widget

These PRD features are visibly implemented in the supplied frontend
code:

-   [x] Floating M.I.A. chat button.
-   [x] Left/right widget positioning.
-   [x] Configurable greeting.
-   [x] Configurable bubble label.
-   [x] Auto-open configuration.
-   [x] External `data-mia-open` launch trigger.
-   [x] Natural-language text input.
-   [x] Chat message UI.
-   [x] Four original quick topics: Products, Orders & Shipping, Returns
    & Refunds, General Help.
-   [x] Topic selection and clearing.
-   [x] Product-link detection and "View Product" cards.
-   [x] Voice input when browser speech recognition is available.
-   [x] Stop/cancel active response.
-   [x] Retry after failure.
-   [x] Start a new conversation.
-   [x] Helpful/not-helpful feedback.
-   [x] Optional negative-feedback note.
-   [x] Desktop and mobile responsive behavior.
-   [x] Keyboard Enter-to-send behavior.
-   [x] Escape-to-close.
-   [x] Focus trapping and focus restoration.
-   [x] Reduced-motion support.
-   [x] Loading/skeleton state.
-   [x] Thinking/replying/idle status states.
-   [x] Error state.
-   [x] Character limit indicator.
-   [x] Shadow DOM isolation.
-   [x] No chat history/PII persistence in the widget itself.

The supplied code explicitly defines the original four categories, voice
input, feedback, retry, responsive behavior, and the store-focused
disclaimer. fileciteturn1file0L59-L64
fileciteturn1file0L337-L340

------------------------------------------------------------------------

# Recommended MVP Implementation Order

1.  [ ] Parenting quick topics.
2.  [ ] Parenting-focused greeting and UI copy.
3.  [ ] Medical disclaimer and safety boundary.
4.  [ ] Medical/symptom query refusal flow.
5.  [ ] Parenting knowledge base / RAG integration.
6.  [ ] Infant myth/fact-checking.
7.  [ ] Nutrition and caretaking guidance.
8.  [ ] Educational → product recommendation flow.
9.  [ ] Product recommendation analytics.
10. [ ] Feedback analytics and knowledge-gap reporting.
11. [ ] Support escalation / human handoff.
12. [ ] Full accessibility and browser testing.
13. [ ] Error/reliability hardening.
14. [ ] Localization and future enhancements.

## Definition of Done

M.I.A. should not be considered feature-complete for the expanded PRD
until it can:

-   [ ] Answer approved parenting questions using the trusted knowledge
    base.
-   [ ] Fact-check parenting/infant myths.
-   [ ] Provide basic nutrition and caretaking education within defined
    boundaries.
-   [ ] Reliably refuse diagnosis, treatment and symptom-based medical
    requests.
-   [ ] Connect relevant educational conversations to appropriate
    products.
-   [ ] Continue supporting products, orders, shipping, returns and
    refunds.
-   [ ] Capture useful feedback and business KPIs.
-   [ ] Escalate questions that require human or professional
    assistance.
-   [ ] Pass accessibility, responsive, voice-input and reliability
    testing.
