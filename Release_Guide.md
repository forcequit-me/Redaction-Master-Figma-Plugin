# Figma Plugin Release Guide for "Redaction Master"

This guide outlines the steps and requirements to successfully publish your plugin to the Figma Community.

## 1. Preparation checklist
Before submitting, ensure your plugin is polished and you have all necessary assets.

### **Plugin Readiness**
- [ ] **Functional Testing**: Ensure no crashes or critical bugs.
- [ ] **Completeness**: Remove any "work in progress" features or temporary content.
- [ ] **UI Consistency**: Ensure the plugin UI matches Figma's design aesthetic (Inter font, standard colors) for a seamless experience.
- [ ] **Support**: Have a valid support email or help center link ready.

### **Visual Assets**
- [ ] **Icon**: 128 x 128 px (PNG/JPG). This will be the app icon in the UI.
- [ ] **Cover Art (Thumbnail)**: 1920 x 1080 px (PNG/JPG/Video). This is the main banner in the Community.
- [ ] **Carousel Media (Optional)**: Up to 9 additional images/videos to showcase features.
- [ ] **Playground File (Optional)**: A Figma file users can duplicate to test your plugin immediately. *Highly recommended for complex plugins.*

### **Metadata**
- [ ] **Name**: Clear and descriptive (e.g., "Redaction Master").
- [ ] **Tagline**: Short, catchy summary (e.g., "Securely redact text and sensitivity data in one click.").
- [ ] **Description**: Detailed explanation of features, usage instructions, and value proposition.
- [ ] **Category**: Likely "Design tools" or "Productivity".
- [ ] **Tags**: Keywords to help discovery (e.g., "redaction", "privacy", "security", "text").

## 2. Submission Process
You must submit from the **Figma Desktop App**.

1.  Open a Figma file.
2.  Go to **Menu > Plugins > Development > Manage plugins in development**.
3.  Click the **... (three dots)** next to your plugin and select **Publish**.
4.  Fill in the **Describe your resource** fields (Name, Tagline, Description, Category).
5.  Upload your **Visual Assets** (Icon, Cover Art).
6.  Complete the **Data Security Disclosure**:
    *   You will be asked a set of standard questions about how your plugin handles data.
    *   *Note:* Since your plugin modifies text on the canvas, be transparent about whether any data leaves Figma (unlikely for a redaction plugin unless you have external logging).
7.  **Licensing & Monetization**:
    *   **Free**: Published under **Community Free Resource License** (standard, permissive).
    *   **Paid (Native)**: *Currently invite-only / closed to new applicants.*
    *   **Paid (Third-Party)**: You can monetize via Gumroad, LemonSqueezy, etc.
        *   You are allowed to link to external payment pages from your plugin UI or Community description.
        *   You must handle license key validation yourself within the plugin code.
8.  Submit for review.

## 3. The Review Process
- **Timeline**: Typically **5-10 business days**.
- **Status**: Your plugin will show an "In Review" badge.
- **Communication**: Figma will email you their decision.
- **Rejection**: If rejected, they will provide feedback. You can fix issues and resubmit.

### **Common Rejection Reasons**
- **Crashes/Bugs**: Obvious runtime errors.
- **"Hello World" Quality**: Plugins that are too simple or serve no real purpose.
- **Ads**: Plugins CANNOT display ads to users.
- **Misleading API Usage**: Deceptive actions or malicious code (immediate ban).

## 4. Becoming an Approved Seller (Monetization)
> [!WARNING]
> **Native Seller Program Paused**
> As of early 2026, Figma is **not approving new creators** to sell directly on Community (native payments). The program is invite-only.

### **how to monetize now:**
Since you likely cannot use Figma's native billing, you must use a **Third-Party Payment Provider** (e.g., Gumroad, LemonSqueezy, Stripe).
1.  **Set up product**: Create a product on the external platform (e.g. "Redaction Master License").
2.  **Implementation**:
    *   Gate your features in the plugin code.
    *   Add a "Upgrade to Pro" button in the plugin UI.
    *   This button opens your external payment URL.
    *   Users buy a key -> Input into Plugin -> Plugin unlocks features.
3.  **Compliance**:
    *   Clear description: "Requires a license key to unlock X features".
    *   No ads: Do not show banner ads; only show relevant upgrade prompts.

## 5. Post-Publishing
- **Support**: You are responsible for fielding user questions/bugs via your support contact.
- **Updates**:
    *   You can push updates anytime.
    *   **Material updates** (major feature changes) may trigger a re-review.
    *   Bug fixes usually go live immediately or quickly.
- **Analytics**: You'll get basic stats on installs and likes.

## Important Policy Notes
- **Privacy Policy**: Required if you collect or process personal user data.
- **Legal**: You agree to the *Developer Terms* and *Creator Agreement*. You own your plugin, but grant Figma a license to distribute it.
- **Trademarks**: Do not use the Figma logo in a way that implies endorsement.

> [!TIP]
> **For Redaction Master specifically**: Ensure your description clearly states that redaction is *visual* (modifying layers) and clarify if original text data is recoverable (e.g. via Undo) or if it is permanently destroyed in the flattened output. This builds trust!
