import type { Metadata } from 'next';
import { LegalDoc, LegalSection } from '@/components/legal-doc';

export const metadata: Metadata = {
  title: 'Privacy Policy | Open Source Resume',
  description:
    'How Open Source Resume collects, uses, stores, and shares personal data, including Google Calendar, Deep Work sessions, screen sharing, and AI features.',
};

const EFFECTIVE_DATE = 'December 29, 2026';

export default function PrivacyPolicyPage() {
  return (
    <LegalDoc title="Privacy Policy" effectiveDate={EFFECTIVE_DATE}>
      <p>
        Open Source Resume (&quot;Open Source Resume,&quot; &quot;we,&quot; &quot;us,&quot; or
        &quot;our&quot;) operates the website at{' '}
        <a
          href="https://www.opensourceresume.org"
          className="text-electric-blue hover:underline"
        >
          www.opensourceresume.org
        </a>{' '}
        (the &quot;Service&quot;). This Privacy Policy explains what information we collect, how we
        use it, and the choices you have. By using the Service, you agree to this policy.
      </p>
      <p>
        Questions about privacy: contact{' '}
        <a href="mailto:usaha@csumb.edu" className="text-electric-blue hover:underline">
          usaha@csumb.edu
        </a>
        .
      </p>

      <LegalSection title="1. Who this policy covers">
        <p>
          The Service is available to the public. It is used by job-seeking candidates (students and
          other users), instructors or mentors who help candidates, and visitors who browse the
          site without signing in.
        </p>
      </LegalSection>

      <LegalSection title="2. Information we collect">
        <p>
          <strong>Account and profile information.</strong> When you create an account by signing
          in with GitHub or with an email sign-in link, we may collect your name, email address,
          profile image, and account identifiers from that sign-in method. You may also provide
          school, major, expected graduation date, LeetCode username, career goals, weekly
          commitment, application and networking targets, and similar profile details.
        </p>
        <p>
          <strong>LeetCode statistics.</strong> If you save a LeetCode username, we request that
          profile&apos;s public problem-solving statistics from LeetCode so we can show progress on
          your dashboard. We store the username; we do not store your LeetCode password.
        </p>
        <p>
          <strong>Activity you enter in the Service.</strong> This can include job applications and
          outreach notes, networking contacts and notes, open-source progress and related links or
          responses, helper-video clicks, partnership selections, and monthly meeting booking
          details. After you finish a partnership, the Service may show you your own reusable
          progress percentages for other partnerships. Instructors may see those percentages for
          coaching.
        </p>
        <p>
          <strong>Instructor accounts.</strong> Instructors sign in with credentials we issue.
          Instructors may set a display name, contact email, meeting location details, and weekly
          availability windows used for student booking. Some instructor accounts are read-only.
        </p>
        <p>
          <strong>Google Calendar information (instructors who choose to connect).</strong> If an
          instructor connects Google Calendar, we receive and process Google user data as described
          in Section 3.
        </p>
        <p>
          <strong>Mentoring notes.</strong> An instructor may link a Google Doc of monthly 1:1
          notes for a student, as described in Section 4.
        </p>
        <p>
          <strong>Deep Work sessions.</strong> If you use Deep Work, we collect schedule choices,
          session records, AI host chat, plans and summaries, screen-share status, screen-check
          results, partner pairing, pod chat, reports, and related attendance details, as described
          in Sections 5 and 6.
        </p>
        <p>
          <strong>Slack reminders.</strong> If Slack reminders are enabled, we may store a Slack
          email you or an instructor provides, the Slack member id we match to that email, and
          records of scheduled reminder messages.
        </p>
        <p>
          <strong>Communications.</strong> We may send transactional emails related to the Service
          (for example, meeting confirmations, calendar invites, inactivity notices, booking
          reminders, Resume Book warnings, or Deep Work absence notices) to the email address
          associated with your account. We may also send Deep Work reminders and related notices
          by Slack direct message when we can match you in our Slack workspace.
        </p>
        <p>
          <strong>Technical data.</strong> Like most websites, we automatically receive standard
          technical information such as IP address, browser type, device information, and pages
          visited. We use session cookies and similar technologies needed to keep you signed in and
          operate the Service. Deep Work may also store a few on-device preferences in your
          browser, such as whether you have seen a headphone hint or hidden a partner for the
          current session. We do not use advertising cookies to track you across other sites.
        </p>
      </LegalSection>

      <LegalSection title="3. Google user data">
        <p>
          Some instructors may connect their Google account so Open Source Resume can sync monthly
          1:1 meetings with Google Calendar. This connection is optional and initiated by the
          instructor.
        </p>
        <p>
          <strong>Google data we access.</strong> With the instructor&apos;s consent, we request:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <code className="rounded bg-gray-100 px-1 text-sm">
              https://www.googleapis.com/auth/calendar.events
            </code>{' '}
            — to read calendar events on the instructor&apos;s primary calendar (so we can show
            busy times and avoid double-booking), and to create, update, and delete calendar events
            for Open Source Resume monthly 1:1 meetings.
          </li>
          <li>
            <code className="rounded bg-gray-100 px-1 text-sm">
              https://www.googleapis.com/auth/userinfo.email
            </code>{' '}
            — to identify the Google account that was connected.
          </li>
        </ul>
        <p>
          <strong>How we use Google user data.</strong> We use this data only to provide the
          instructor-facing calendar connection and student meeting-scheduling features in the
          Service: checking availability, creating recurring monthly meeting events, moving or
          canceling those meetings, and displaying connection status (including the connected Google
          email).
        </p>
        <p>
          <strong>How we store Google user data.</strong> We store OAuth access and refresh tokens
          in encrypted form in our database, along with the connected Google email address and
          related connection metadata (such as token expiry and granted scopes). Meeting records in
          our database may include Google Calendar event IDs needed to update or remove those
          events. We do not download or permanently store the full contents of an instructor&apos;s
          calendar beyond what is needed to operate scheduling in the Service.
        </p>
        <p>
          <strong>Sharing of Google user data.</strong> We do not sell Google user data. We do not
          share Google user data with third parties for advertising, marketing, or data brokerage.
          Limited technical processing may occur through our infrastructure providers (for example,
          hosting and database services) solely to operate the Service, under obligations to protect
          the data.
        </p>
        <p>
          <strong>Google API Services User Data Policy / Limited Use.</strong> Open Source
          Resume&apos;s use and transfer to any other app of information received from Google APIs
          will adhere to the{' '}
          <a
            href="https://developers.google.com/terms/api-services-user-data-policy"
            className="text-electric-blue hover:underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements. In particular:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            We use Google user data only to provide or improve user-facing features that are
            prominent in the Service (calendar sync and meeting scheduling).
          </li>
          <li>
            We do not use Google user data for serving advertisements, personalized ads, or
            credit-worthiness decisions.
          </li>
          <li>
            We do not sell Google user data or transfer it except as needed to provide the Service
            with user consent, for security, to comply with law, or as part of a merger or sale
            after obtaining required consent.
          </li>
          <li>
            We do not use Google user data to train generalized artificial intelligence or machine
            learning models.
          </li>
          <li>
            Human access to Google user data is limited to cases such as user-requested support
            with consent, security investigations, or legal compliance.
          </li>
        </ul>
        <p>
          <strong>Disconnecting Google.</strong> Instructors can disconnect Google Calendar from
          the instructor dashboard. After disconnect, we stop using that Google account for new
          calendar operations and remove or invalidate stored Google OAuth tokens associated with
          the connection. Instructors can also revoke access at{' '}
          <a
            href="https://myaccount.google.com/permissions"
            className="text-electric-blue hover:underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            Google Account permissions
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="4. Mentoring notes">
        <p>
          An instructor may paste a link to a Google Doc that holds a student&apos;s monthly 1:1
          notes. The instructor is responsible for sharing that document so anyone with the link
          can view it. We download the document as plain text from Google&apos;s export link. This
          does not use the instructor&apos;s Google Calendar connection and does not ask the
          student to sign in to Google.
        </p>
        <p>
          We store the document link, when we last tried to read it, whether the last read failed,
          and a hash used to detect changes. We use the two newest dated entries to extract
          student action items. We send those entries, the current action-item list, and recent
          Deep Work plans and summaries to our AI provider so it can list concrete student tasks.
          We store the resulting action items and whether later sessions appear to have worked on
          them. We do not store the notes text itself. Older notes entries are not used for this
          feature.
        </p>
        <p>
          Instructors can see the linked document, sync status, and the action-item checklist.
          Students may see a link to the notes document in a Deep Work session and may receive
          suggestions based on open action items. Students do not see the instructor checklist
          itself.
        </p>
      </LegalSection>

      <LegalSection title="5. Deep Work sessions, screen sharing, and partners">
        <p>
          Deep Work is a scheduled focused-work feature. Students pick weekly time slots, may skip
          or move a single week, and may start a practice session. When a student joins, we create
          a session record with the scheduled times, status, and related activity.
        </p>
        <p>
          <strong>AI host chat.</strong> During a session, the student chats with an AI host. We
          store that conversation, the plan the host captures, and the end-of-session summary. The
          instructor dashboard shows the saved plan, summary, attendance, lateness, early end,
          screen-share timing, and the first screen-check result. It does not display the full AI
          host conversation.
        </p>
        <p>
          <strong>Screen sharing and live audio.</strong> When live rooms are configured, a
          student may share a screen or window. The Service does not request camera access. After
          students are paired, a student may optionally turn on a microphone. Screen video and
          microphone audio travel from the browser to our real-time communications provider
          (LiveKit) and then to people in that room: the student, a paired partner when pairing is
          in use, and an instructor who drops in. We do not record Deep Work sessions. Live
          screen and audio are not stored in our database.
        </p>
        <p>
          <strong>Screen checks.</strong> While a student is sharing, the browser keeps a small
          number of still frames from that student&apos;s own screen share, in memory only. On a
          check, those frames are combined into one image and sent to our servers, then to our AI
          provider, along with the session plan. We store only the check time, whether the student
          appeared on track, a short note, and how many frames were used. We do not write the
          screenshot image to our database or logs.
        </p>
        <p>
          <strong>Partner pods.</strong> Students in the same time slot may be paired into a pair
          or trio. Partners can see each other&apos;s shared screens, hear a partner whose
          microphone is on, and use pod chat. Pod chat is stored so the conversation can be
          delivered and reviewed. Instructors can read pod chat, including messages an instructor
          later removes. A student may report a partner or a partner&apos;s message; we store the
          report, the people involved, any related message, and an optional reason, and we may
          send an alert to instructors in Slack.
        </p>
        <p>
          <strong>Instructor observation.</strong> Instructors can see live room status (for
          example, whether a student is connected, sharing, or has a microphone on), drop in to
          watch shared screens and hear microphones, speak to the room, write in pod chat, mute a
          student microphone, remove a student from a pod, and review reports.
        </p>
        <p>
          <strong>Attendance.</strong> If a student does not join a scheduled session, we may log
          an absence and email the student. A skip made ahead of time is logged as an absence
          without that email. Practice sessions are listed for instructors and left out of
          attendance counts.
        </p>
      </LegalSection>

      <LegalSection title="6. Artificial intelligence">
        <p>
          We use Anthropic&apos;s Claude API to operate Deep Work. Depending on the feature, we
          may send:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>the student&apos;s name, session timing, AI host chat, plan, and summary</li>
          <li>action items drawn from mentoring notes</li>
          <li>the two newest mentoring-notes entries used to extract those items</li>
          <li>recent Deep Work plans and summaries used to mark items as attempted</li>
          <li>a screen-check contact sheet and the session plan</li>
        </ul>
        <p>
          We use the AI output to reply in the session, save plans and summaries, suggest next
          work, extract action items, and produce screen-check results and short notes. We do not
          use this information to train our own generalized AI or machine learning models.
          Anthropic processes API content under its commercial terms. Those terms state that
          Anthropic does not train models on customer content from the API by default.
        </p>
        <p>
          AI output can be incomplete or wrong. Students should treat it as coaching support, not
          as a complete record of their work.
        </p>
      </LegalSection>

      <LegalSection title="7. How we use information (generally)">
        <p>We use personal information to:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>Provide, maintain, and improve the Service</li>
          <li>Authenticate users and secure accounts</li>
          <li>Track candidate progress, applications, networking, and open-source work</li>
          <li>Schedule and manage monthly meetings between candidates and instructors</li>
          <li>Run Deep Work sessions, pairing, screen checks, and instructor observation</li>
          <li>Extract mentoring action items and support coaching follow-through</li>
          <li>Send service-related emails, Slack messages, and notifications</li>
          <li>Respond to support requests and enforce our Terms of Service</li>
          <li>Comply with legal obligations</li>
        </ul>
      </LegalSection>

      <LegalSection title="8. How we share information">
        <p>We may share information in these situations:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Within the Service.</strong> Instructors and authorized mentors may see
            candidate progress, meeting information, Deep Work plans, summaries, attendance,
            screen-check results, pod chat, reports, mentoring-note links, and action items needed
            to coach users. Meeting details may appear on an instructor&apos;s connected Google
            Calendar. During Deep Work, a paired partner can see a student&apos;s shared screen,
            hear that student&apos;s microphone if it is on, and read pod chat.
          </li>
          <li>
            <strong>Service providers.</strong> Vendors that host our application, database, email
            delivery, real-time video and audio, Slack messaging, or AI processing may process data
            on our behalf to run the Service. If you save a LeetCode username, we send that
            username to LeetCode to retrieve public statistics.
          </li>
          <li>
            <strong>Legal and safety.</strong> If required by law, or to protect rights, safety, or
            the integrity of the Service.
          </li>
          <li>
            <strong>Business transfers.</strong> If we are involved in a merger, acquisition, or
            asset sale, information may be transferred subject to this policy and applicable
            consent requirements (including for Google user data).
          </li>
        </ul>
        <p>We do not sell personal information.</p>
      </LegalSection>

      <LegalSection title="9. Data retention">
        <p>
          We retain account and activity data for as long as your account remains active or as
          needed to provide the Service, resolve disputes, and meet legal requirements. Meeting and
          calendar-related records are kept while needed for scheduling history and operations.
          Encrypted Google OAuth tokens are retained only while an instructor&apos;s Google Calendar
          remains connected (or briefly thereafter while cleanup completes). Deep Work session
          records, chats, plans, summaries, screen-check results, pod chat, reports, absences, and
          Slack scheduling records are kept while needed for coaching history and operations.
          Screen-check images are discarded after the check is processed and are not stored in our
          database. Mentoring-notes text is not stored; extracted action items may be kept as
          coaching history, including items later marked inactive.
        </p>
      </LegalSection>

      <LegalSection title="10. Your choices and rights">
        <p>
          You may update certain profile information in your account settings, change Deep Work
          slots, set a Slack email used for reminders, and choose whether to turn on a microphone
          after pairing. You may request access to, correction of, or deletion of your personal
          information by emailing{' '}
          <a href="mailto:usaha@csumb.edu" className="text-electric-blue hover:underline">
            usaha@csumb.edu
          </a>
          . We will respond within a reasonable time. California residents may have additional
          rights under the CCPA/CPRA; to exercise them, contact us at the same email. We do not sell
          personal information, and we do not share it for cross-context behavioral advertising.
        </p>
      </LegalSection>

      <LegalSection title="11. Security">
        <p>
          We use reasonable administrative and technical safeguards, including encrypted storage of
          Google OAuth tokens and access controls for instructor and user accounts. Deep Work
          screen checks are designed so screenshot images are not stored in our database. No method
          of transmission or storage is completely secure, and we cannot guarantee absolute
          security. Anything visible on a shared screen may be seen by a partner or an instructor
          in the live room, so you should close unrelated private information before sharing.
        </p>
      </LegalSection>

      <LegalSection title="12. Children">
        <p>
          The Service is not directed to children under 13, and we do not knowingly collect
          personal information from children under 13. If you believe a child has provided us
          information, contact us and we will take appropriate steps to delete it.
        </p>
      </LegalSection>

      <LegalSection title="13. International users">
        <p>
          The Service is operated from the United States. If you access it from another country,
          your information may be processed in the United States, where laws may differ from those
          in your jurisdiction.
        </p>
      </LegalSection>

      <LegalSection title="14. Changes to this policy">
        <p>
          We may update this Privacy Policy from time to time. We will post the updated version on
          this page and revise the effective date. If we change how we use Google user data in a
          material way, we will provide notice and obtain any consent required before using that
          data for the new purpose.
        </p>
      </LegalSection>

      <LegalSection title="15. Contact">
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
