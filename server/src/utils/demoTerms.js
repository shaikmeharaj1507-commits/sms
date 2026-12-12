const DEMO_POLICY_VERSION = '2026-12-13-v3';

const DEMO_POLICY = [
  {
    id: 'application-review',
    title: '1. Application and approval',
    critical: true,
    text: 'Submitting this application does not create an active school portal. The institution and its first Institution Administrator remain unable to sign in until a Super Admin approves the request. The 30-day trial begins at the server-recorded approval time, not when this form is submitted.',
  },
  {
    id: 'trial-and-grace',
    title: '2. Trial and grace period',
    critical: true,
    text: 'Approval gives the institution 30 consecutive days with all currently available product feature suites, subject to the product’s normal quotas and technical availability. A 5-day grace period follows the trial with access retained and upgrade reminders shown. At the end of that grace period, the institution portal and its roles are locked unless a paid subscription has been verified or Super Admin has granted a temporary unlock.',
  },
  {
    id: 'plan-and-payment',
    title: '3. Plans and payment',
    critical: true,
    text: 'Submitting this demo request does not charge you or start a paid subscription. Choosing a plan sends a request to Super Admin; it is not a payment. Paid access starts only after payment is verified and activated by Super Admin through the platform’s current process. This application does not collect payment details.',
  },
  {
    id: 'data-collected',
    title: '4. Information collected for this request',
    critical: false,
    text: 'The platform stores the institution name, code, type, grade range, address and contact details you provide; the proposed administrator’s name, email and phone; the administrator account credential as a salted password hash; review outcome and notes; and the policy version and server timestamp for your acceptance. Do not put passwords or sensitive learner information into free-text fields.',
  },
  {
    id: 'purpose-and-access',
    title: '5. Why the information is used and who can see it',
    critical: false,
    text: 'Application details are used to check and review the request, create the institution and initial administrator account, provide portal access after approval, operate the demo, send in-app trial notices, handle subscription requests, and protect the service. Super Admins can review applications. After approval, the institution’s authorized roles can access data within their permissions. Platform operators may access information when needed for authorized support, security, or administration.',
  },
  {
    id: 'institution-data',
    title: '6. Data entered during the demo',
    critical: true,
    text: 'The institution is responsible for deciding what learner, family, staff, finance, health, and other records to enter, and for having the authority and notices or permissions required for those records. Enter only information the institution is authorized to use. This notice covers the demo application and platform handling; it is not a learner/parent privacy notice and does not replace notices or permissions your institution may need to provide. The platform stores institution records under the institution account and applies tenant access controls; no online system can promise zero security risk.',
  },
  {
    id: 'storage-and-hosting',
    title: '7. Storage and service providers',
    critical: false,
    text: 'Application and product data are stored by the platform backend and its configured hosting/database services. This application page does not identify the hosting region or a complete processor list. If your institution has provider, locality, or data-handling requirements, check them before entering personal learner data.',
  },
  {
    id: 'retention',
    title: '8. Retention, lock, and deletion',
    critical: true,
    text: 'If an application is rejected or a trial expires, the portal is disabled but the institution and its records are preserved. The current demo flow does not automatically delete pending, rejected, or expired-demo data and does not promise a fixed purge date. The app has no self-service deletion action. Any later data-handling or deletion request must be reviewed by platform administration against applicable legal, contractual, backup, and security obligations. Suspected trial tampering is rejected and may be audited; it does not automatically erase institution data.',
  },
  {
    id: 'notices-and-changes',
    title: '9. Notices and policy version',
    critical: false,
    text: 'Trial reminders are delivered through the institution notice feed and supported realtime updates. This demo request does not promise email reminders. The platform records the version of this notice and the server time when you accept it. If the terms change before submission, review and accept the current version again.',
  },
  {
    id: 'privacy-requests',
    title: '10. Privacy and data requests',
    critical: false,
    text: 'For learner and institution records, contact the Institution Administrator. For the demo application or initial administrator account, contact platform administration through the support channel provided during onboarding. This demo request screen does not currently provide a self-service privacy-rights or deletion request tool.',
  },
  {
    id: 'representative',
    title: '11. Institution representative confirmation',
    critical: true,
    text: 'By continuing, you confirm that you are authorized to submit this request for the institution, that the details are accurate to the best of your knowledge, and that you have read the demo terms and privacy notice. This confirmation is recorded with the application.',
  },
];

module.exports = { DEMO_POLICY_VERSION, DEMO_POLICY };
