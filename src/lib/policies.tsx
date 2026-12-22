import { formatMoney, store } from "./config";
import { analyticsToken } from "@/lib/seo";

// TEMPLATE POLICIES. These are a starting point, not legal advice.
// Have them reviewed for the business's state before launch.
const updated = "December 21, 2026";
const email = store.supportEmail;
const free = formatMoney(store.freeShippingThresholdCents);

export const policies: Record<string, { title: string; body: React.ReactNode }> = {
  terms: {
    title: "Terms of Service",
    body: (
      <>
        <p>These Terms of Service (&quot;Terms&quot;) govern your use of the {store.name} website and any purchase you make from us. By using the site or placing an order, you agree to these Terms.</p>
        <h2>Orders and pricing</h2>
        <p>All prices are in U.S. dollars. We may change prices at any time, but changes won&apos;t affect orders already placed. We reserve the right to refuse or cancel any order, including orders with pricing errors or suspected fraud. If we cancel a paid order, we will refund you in full.</p>
        <h2>Payment</h2>
        <p>Payments are processed securely by Stripe. We never see or store your full card number. By submitting payment you confirm you are authorized to use the payment method.</p>
        <h2>Accounts</h2>
        <p>You are responsible for keeping your password confidential and for activity under your account. Tell us right away if you suspect unauthorized access.</p>
        <h2>Subscriptions</h2>
        <p>Subscriptions renew automatically at the interval you choose and are charged to your saved payment method until you cancel. See our Cancellation Policy for details.</p>
        <h2>Product use</h2>
        <p>Our products are for external use only. Ingredients are listed on the product pages. If a product has no list yet, or you have an allergy, ask us before you order. Some products contain sweet almond oil (a tree nut) and beeswax. Patch-test on a small area if you have sensitive skin or allergies, and stop use if irritation occurs. Our products are not intended to diagnose, treat, cure or prevent any disease.</p>
        <h2>Reviews</h2>
        <p>By posting a review you grant us a non-exclusive, royalty-free license to display it. We may remove reviews that are abusive, off-topic or misleading.</p>
        <h2>Intellectual property</h2>
        <p>All content on this site, including text, graphics and logos, belongs to {store.name} and may not be used without permission.</p>
        <h2>Limitation of liability</h2>
        <p>To the fullest extent permitted by law, {store.name} is not liable for indirect, incidental or consequential damages arising from your use of the site or products. Our total liability for any claim is limited to the amount you paid for the product in question.</p>
        <h2>Changes</h2>
        <p>We may update these Terms from time to time. The &quot;last updated&quot; date shows when they were last revised.</p>
        <h2>Contact</h2>
        <p>Questions? Email <a href={`mailto:${email}`}>{email}</a>.</p>
      </>
    ),
  },
  privacy: {
    title: "Privacy Policy",
    body: (
      <>
        <p>This policy explains what personal information {store.name} collects, how we use it, and your choices.</p>
        <h2>Information we collect</h2>
        <ul>
          <li><strong>Account information:</strong> name, email address and a securely hashed password.</li>
          <li><strong>Order information:</strong> shipping address, phone number, items purchased and order history.</li>
          <li><strong>Payment information:</strong> handled entirely by Stripe. We do not receive or store full card numbers.</li>
          <li><strong>Reviews</strong> you choose to send. We show them with your first name and last initial.</li>
          <li><strong>Wholesale inquiries:</strong> your name, business, email, phone number and message, when you fill in the wholesale form.</li>
          <li><strong>Browser storage:</strong> we keep your cart and recently viewed items in your browser&apos;s local storage, plus a cookie that keeps you logged in.</li>
          {analyticsToken && (
            <li><strong>Visit statistics:</strong> we use Cloudflare Web Analytics to count page views. It does not use cookies or follow you across other websites.</li>
          )}
        </ul>
        <h2>How we use it</h2>
        <ul>
          <li>To process, ship and support your orders and subscriptions</li>
          <li>To send order confirmations, shipping updates and account notices</li>
          <li>To answer wholesale inquiries</li>
          <li>To prevent fraud and keep the site secure</li>
          <li>To comply with tax and legal obligations</li>
        </ul>
        <h2>Who we share it with</h2>
        <p>We share information only with service providers who help us run the store: Stripe (payments and tax calculation), our shipping carriers, our email provider{analyticsToken ? ", our hosting provider, and Cloudflare (visit statistics)" : ", and our hosting provider"}. We do not sell your personal information.</p>
        <h2>Retention</h2>
        <p>We keep order records as long as needed for accounting and tax purposes. You can ask us to delete your account at any time.</p>
        <h2>Your rights</h2>
        <p>Depending on where you live (for example, California under the CCPA/CPRA), you may have the right to access, correct or delete your personal information. Email <a href={`mailto:${email}`}>{email}</a> and we&apos;ll respond within 30 days.</p>
        <h2>Children</h2>
        <p>Our site is not directed to children under 13, and we do not knowingly collect their information.</p>
        <h2>Contact</h2>
        <p>Email <a href={`mailto:${email}`}>{email}</a> with any privacy questions.</p>
      </>
    ),
  },
  refund: {
    title: "Refund & Return Policy",
    body: (
      <>
        <p>We want you to love every bar. If something isn&apos;t right, we&apos;ll make it right.</p>
        <h2>30-day happiness guarantee</h2>
        <p>If you&apos;re not happy with your purchase, contact us within 30 days of delivery for a refund or replacement. Because these are personal-care products, we can&apos;t resell opened items, so for most claims you don&apos;t need to send anything back.</p>
        <h2>Damaged or incorrect items</h2>
        <p>If your order arrives damaged or wrong, email <a href={`mailto:${email}`}>{email}</a> within 14 days of delivery with your order number and a photo. We&apos;ll send a replacement or refund at no cost to you.</p>
        <h2>How refunds work</h2>
        <p>Approved refunds go back to your original payment method within 5 to 10 business days. Original shipping charges are refundable only when the error was ours.</p>
        <h2>Exceptions</h2>
        <p>Orders older than 30 days aren&apos;t eligible for refunds.</p>
      </>
    ),
  },
  shipping: {
    title: "Shipping Policy",
    body: (
      <>
        <h2>Where we ship</h2>
        <p>We currently ship within the United States.</p>
        <h2>Rates</h2>
        <ul>
          <li>Standard shipping (3 to 7 business days): {formatMoney(store.standardShippingCents)}, <strong>free on orders over {free}</strong></li>
          <li>Express shipping (1 to 3 business days): {formatMoney(store.expressShippingCents)}</li>
        </ul>
        <h2>Processing time</h2>
        <p>Orders ship within 1 to 3 business days. You&apos;ll get a tracking email as soon as your order leaves us.</p>
        <h2>Sales tax</h2>
        <p>Sales tax is calculated at checkout based on your shipping address.</p>
        <h2>Summer heat</h2>
        <p>Lotion bars are made from butters and beeswax, so they can soften in hot weather, just like chocolate. If yours arrives soft, close the tin and put it in the fridge for about 15 minutes and it will firm right back up.</p>
        <h2>Lost packages</h2>
        <p>If tracking shows delivered but you can&apos;t find your package, contact us within 14 days and we&apos;ll help.</p>
      </>
    ),
  },
  cancellation: {
    title: "Cancellation Policy",
    body: (
      <>
        <h2>One-time orders</h2>
        <p>You can cancel an order for a full refund until it ships, usually within 24 hours of purchase. Email <a href={`mailto:${email}`}>{email}</a> with your order number. Once an order ships, our Refund Policy applies.</p>
        <h2>Subscriptions</h2>
        <p>Subscribe &amp; Save renews automatically at the interval you selected (every 1, 2 or 3 months) and charges your saved payment method the price you subscribed at. You can cancel any time from <strong>My Account → Manage subscriptions</strong>. To skip or change a delivery, email us before your next renewal date.</p>
        <ul>
          <li>Cancel before your next renewal date and you won&apos;t be charged again.</li>
          <li>There are no cancellation fees and no minimum number of orders.</li>
          <li>Renewals that have already been charged follow the one-time order rules above.</li>
        </ul>
        <p>We&apos;ll email you a reminder before renewals when required by law in your state.</p>
      </>
    ),
  },
};

export const policyUpdated = updated;
