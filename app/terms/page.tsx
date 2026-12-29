import type { Metadata } from 'next';
import { LegalDoc, LegalSection } from '@/components/legal-doc';

export const metadata: Metadata = {
  title: 'Terms of Service | Open Source Resume',
  description: 'Terms of Service for using Open Source Resume at www.opensourceresume.org.',
};

const EFFECTIVE_DATE = 'December 29, 2026';

export default function TermsOfServicePage() {
  return (
    <LegalDoc title="Terms of Service" effectiveDate={EFFECTIVE_DATE}>
      <p>
        These Terms of Service (&quot;Terms&quot;) govern your access to and use of Open Source
        Resume at{' '}
        <a
          href="https://www.opensourceresume.org"
          className="text-electric-blue hover:underline"
        >
          www.opensourceresume.org
        </a>{' '}
        (the &quot;Service&quot;). By accessing or using the Service, you agree to these Terms. If
        you do not agree, do not use the Service.
      </p>
      <p>
        Contact:{' '}
        <a href="mailto:usaha@csumb.edu" className="text-electric-blue hover:underline">
          usaha@csumb.edu
        </a>
        .
      </p>

      <LegalSection title="1. The Service">
        <p>
          Open Source Resume helps candidates build and track open-source and career progress toward
          hiring-manager-defined benchmarks. Features may include progress tracking, application and
          networking boards, onboarding, instructor coaching tools, scheduling of monthly meetings,
          Deep Work sessions with an AI host, partner pairing, screen sharing, and related
          reminders. We may change, suspend, or discontinue features at any time.
        </p>
        <p>
          Some program rules, such as monthly 1:1 meetings or remaining in the Resume Book, may
          apply to participants. We may send notices about inactivity, missed or unscheduled
          meetings, or Deep Work absences, and we may remove a participant from the Resume Book
          under those program rules.
        </p>
      </LegalSection>

      <LegalSection title="2. Eligibility and accounts">
        <p>
          You must be able to form a binding contract under applicable law to use the Service. The
          Service is not intended for children under 13.
        </p>
        <p>
          You are responsible for your account credentials and for activity under your account.
          Candidate accounts typically authenticate through GitHub or an email sign-in link.
          Instructor accounts use credentials we provide. Keep your login information confidential
          and notify us promptly of unauthorized use.
        </p>
        <p>
          You agree to provide accurate information and to keep your profile reasonably up to date.
        </p>
      </LegalSection>

      <LegalSection title="3. Acceptable use">
        <p>You agree not to:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>Use the Service for unlawful, harmful, or fraudulent purposes</li>
          <li>Harass, abuse, or mislead other users, instructors, or Deep Work partners</li>
          <li>Upload malware or attempt to disrupt or reverse engineer the Service</li>
          <li>Access another user&apos;s account or data without authorization</li>
          <li>
            Misrepresent your identity, achievements, applications, or open-source contributions
          </li>
          <li>
            Use automated scraping or bulk extraction of the Service except as expressly allowed by
            us
          </li>
          <li>Interfere with Google Calendar, Slack, live rooms, or other integrations in abusive ways</li>
          <li>
            Share another person&apos;s private information on screen, in chat, or in a report
            without a legitimate reason
          </li>
          <li>
            Record, copy, or redistribute another person&apos;s screen, voice, or chat from a Deep
            Work session without permission, except as needed to report a safety or conduct issue
            to instructors
          </li>
        </ul>
        <p>We may suspend or terminate accounts that violate these Terms.</p>
      </LegalSection>

      <LegalSection title="4. User content">
        <p>
          You retain ownership of content you submit (for example, notes, links, progress
          entries, Deep Work chat, plans, summaries, and pod chat). You grant Open Source Resume a
          non-exclusive, worldwide, royalty-free license to host, store, display, and process that
          content as needed to operate and improve the Service.
        </p>
        <p>
          You represent that you have the rights to submit the content you provide and that it does
          not infringe others&apos; rights. If you share your screen, you are responsible for what
          appears on that screen.
        </p>
      </LegalSection>

      <LegalSection title="5. Deep Work sessions">
        <p>
          Deep Work lets students reserve weekly work sessions, join a live room, plan with an AI
          host, and optionally work alongside a partner. When live rooms are available, screen
          sharing is required for the first part of a session, currently the first 30 minutes,
          until the first screen check. After that check, continued sharing is the student&apos;s
          choice. Ending a session and writing a summary do not require sharing.
        </p>
        <p>
          While you share, a paired partner can see your screen, and an instructor who drops in can
          see shared screens in that room. After pairing, you may turn on a microphone. Camera
          access is not requested. We do not record Deep Work sessions. Periodic screen checks send
          still frames of your shared screen to our AI provider to compare progress with your
          plan. Those images are not stored in our database. Details are in our{' '}
          <a href="/privacy" className="text-electric-blue hover:underline">
            Privacy Policy
          </a>
          .
        </p>
        <p>
          Pod chat is visible to the people in the pod and to instructors. You may report a
          partner or a message. Instructors may mute a microphone, remove a message, or move a
          student out of a pod. Hiding a partner in your own view is a local convenience and does
          not notify instructors; use the report control for issues they should see.
        </p>
        <p>
          If you pick a slot and do not join, we may log an absence. You may skip or move a single
          week before that session starts. Practice sessions are for trying the room and are left
          out of instructor attendance counts.
        </p>
      </LegalSection>

      <LegalSection title="6. Artificial intelligence">
        <p>
          The Service uses AI to host Deep Work chat, capture plans and summaries, suggest work
          from mentoring notes, and review screen-check images. AI output may be incomplete,
          delayed, or wrong. It is educational support, not professional, legal, or employment
          advice, and it is not a substitute for your own judgment. Do not paste secrets,
          passwords, or other people&apos;s private information into the AI host chat or onto a
          shared screen.
        </p>
      </LegalSection>

      <LegalSection title="7. Third-party services">
        <p>
          The Service may integrate with third parties such as GitHub (sign-in), email delivery,
          Google Calendar (optional instructor calendar sync), Google Docs (instructor-linked
          mentoring notes), LeetCode (public statistics for a username you provide), Slack
          (reminders and report alerts), LiveKit (live screen sharing and audio), and Anthropic
          (AI processing). Your use of those services is also subject to their terms and privacy
          policies. We are not responsible for third-party services we do not control.
        </p>
        <p>
          If an instructor connects Google Calendar, Google user data is handled as described in our{' '}
          <a href="/privacy" className="text-electric-blue hover:underline">
            Privacy Policy
          </a>
          . If an instructor links a mentoring-notes document, that instructor is responsible for
          the document&apos;s sharing settings and contents.
        </p>
      </LegalSection>

      <LegalSection title="8. Mentorship and career outcomes">
        <p>
          Open Source Resume provides tools, pathways, and coaching-related features, including
          instructor observation of Deep Work and AI coaching support. We do not guarantee
          interviews, job offers, internships, or any particular career outcome. Advice,
          benchmarks, and AI suggestions shared through the Service are educational and
          informational, not professional, legal, or employment advice.
        </p>
      </LegalSection>

      <LegalSection title="9. Intellectual property">
        <p>
          The Service, including its design, software, branding, and original content (excluding
          user content), is owned by Open Source Resume or its licensors and is protected by
          intellectual property laws. You may not copy, modify, or distribute our materials except
          with our prior written permission or as allowed by law.
        </p>
      </LegalSection>

      <LegalSection title="10. Disclaimers">
        <p>
          THE SERVICE IS PROVIDED &quot;AS IS&quot; AND &quot;AS AVAILABLE&quot; WITHOUT WARRANTIES
          OF ANY KIND, WHETHER EXPRESS OR IMPLIED, INCLUDING MERCHANTABILITY, FITNESS FOR A
          PARTICULAR PURPOSE, AND NON-INFRINGEMENT. WE DO NOT WARRANT THAT THE SERVICE WILL BE
          UNINTERRUPTED, ERROR-FREE, OR COMPLETELY SECURE. LIVE ROOMS, SCREEN SHARING, AI
          FEATURES, AND THIRD-PARTY INTEGRATIONS MAY BE UNAVAILABLE OR MAY FAIL.
        </p>
      </LegalSection>

      <LegalSection title="11. Limitation of liability">
        <p>
          TO THE MAXIMUM EXTENT PERMITTED BY LAW, OPEN SOURCE RESUME AND ITS OPERATORS WILL NOT BE
          LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR ANY
          LOSS OF PROFITS, DATA, OR OPPORTUNITIES, ARISING FROM YOUR USE OF THE SERVICE. OUR TOTAL
          LIABILITY FOR ANY CLAIM ARISING OUT OF THESE TERMS OR THE SERVICE WILL NOT EXCEED ONE
          HUNDRED U.S. DOLLARS (US $100) OR THE AMOUNT YOU PAID US IN THE TWELVE MONTHS BEFORE THE
          CLAIM, WHICHEVER IS GREATER.
        </p>
        <p>
          Some jurisdictions do not allow certain limitations; in those places, our liability is
          limited to the fullest extent permitted by law.
        </p>
      </LegalSection>

      <LegalSection title="12. Indemnification">
        <p>
          You agree to indemnify and hold harmless Open Source Resume and its operators from claims,
          damages, and expenses (including reasonable attorneys&apos; fees) arising from your use of
          the Service, your content, what you display while sharing a screen, or your violation of
          these Terms.
        </p>
      </LegalSection>

      <LegalSection title="13. Termination">
        <p>
          You may stop using the Service at any time. We may suspend or terminate access if you
          violate these Terms or if we discontinue the Service. Provisions that by their nature
          should survive termination (including disclaimers, limitations of liability, and
          governing law) will survive.
        </p>
        <p>
          To request deletion of your account data, email{' '}
          <a href="mailto:usaha@csumb.edu" className="text-electric-blue hover:underline">
            usaha@csumb.edu
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="14. Privacy">
        <p>
          Our collection and use of personal information is described in our{' '}
          <a href="/privacy" className="text-electric-blue hover:underline">
            Privacy Policy
          </a>
          , which is incorporated into these Terms by reference.
        </p>
      </LegalSection>

      <LegalSection title="15. Changes to these Terms">
        <p>
          We may update these Terms by posting a revised version on this page with an updated
          effective date. Continued use of the Service after changes become effective constitutes
          acceptance of the revised Terms.
        </p>
      </LegalSection>

      <LegalSection title="16. Governing law">
        <p>
          These Terms are governed by the laws of the State of California, United States, without
          regard to conflict-of-law rules. Courts located in California will have exclusive
          jurisdiction over disputes arising from these Terms or the Service, except where
          applicable law requires otherwise.
        </p>
      </LegalSection>

      <LegalSection title="17. Contact">
        <p>
          Open Source Resume
          <br />
          California, United States
          <br />
          Email:{' '}
          <a href="mailto:usaha@csumb.edu" className="text-electric-blue hover:underline">
            usaha@csumb.edu
          </a>
        </p>
      </LegalSection>
    </LegalDoc>
  );
}
