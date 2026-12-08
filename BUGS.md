# Yacht Labs Bug Log & Component Reference

## Component Naming Reference
- **Accelerator Lab** (Inference): `Inference.tsx`
- **Assembler Lab** (Synthesis): `Synthesis.tsx`
- **Distribution Engine** (Kinetics): `Kinetics.tsx`
- **Visual Studio** (Edit): `VisualEditor.tsx`
- **Architect Lab** (Design): `DesignSystem.tsx`
- **Workbench** (Dashboard): `Studio.tsx`

## Active Bugs & Tasks
- [ ] **Auth**: Handle `auth/popup-closed-by-user` gracefully.
- [ ] **Pricing**: Free plan "Get Started" should trigger Google Login, not Stripe.
- [ ] **Pricing**: Pro plan should require sign-in first, then upgrade popover.
- [ ] **Navigation**: Add "Back to Dashboard" button in all Lab modules.
- [ ] **Navigation**: Fix navigation from open project back to list of projects on Dashboard.
- [ ] **Inference**: Add Copy button for prompt output.
- [ ] **Inference**: Fix raw source code overflow and dense spacing in chat bubbles.
- [ ] **Synthesis**: Fix "Cancel build" functionality.
- [ ] **Synthesis**: Remove iPhone/device preview selector and preview button (3 buttons).
- [ ] **Ship**: Name builds after the title of the brand/app/deck from Inference.
- [ ] **Ship**: Fix folder and dropdown in Ship navigator.
- [ ] **Ship**: Remove residual HTML wrapper around builds.
- [ ] **Ship**: Default view should be large desktop.
- [ ] **Ship**: Handle/format different file types (Architecture, Python).
- [ ] **Ship**: Ship AI assistant should be a simple chatbot for support tickets.
- [ ] **Design Lab**: Implement component library blueprint generator.
- [ ] **Settings**: Allow users to cancel, manage subscriptions, or delete account.
- [ ] **Onboarding**: Restore onboarding tutorial.
- [ ] **Founder Access**: Add custom discount code, fix viewport issues.
- [ ] **Founder Certificate**: Fix length/viewport issues.
