import type {Language} from '../../shared/types';
import type {WorkerEnv} from '../types';

export type EmailTemplateKey =
  | 'registration_ack'
  | 'welcome'
  | 'receipt_ack'
  | 'payment_confirm'
  | 'payment_reject'
  | 'owner_new_reg'
  | 'owner_enquiry'
  | 'schedule_change'
  | 'class_reminder'
  | 'payment_deadline_reminder'
  | 'special_course_announcement';

interface EmailTemplatePayload {
  studentName?: string;
  guardianName?: string;
  referenceCode?: string;
  courseTitle?: string;
  sessionTime?: string;
  venue?: string;
  amountHkd?: number;
  remarks?: string;
  senderName?: string;
  senderEmail?: string;
  enquirySubject?: string;
  enquiryMessage?: string;
  announcementTitle?: string;
  announcementBody?: string;
}

export function renderBilingualEmail(
  templateKey: EmailTemplateKey,
  lang: Language,
  data: EmailTemplatePayload,
): {subject: string; text: string} {
  const zh = lang === 'zh-HK';
  const ref = data.referenceCode ?? '';
  const course = data.courseTitle ?? '';

  switch (templateKey) {
    case 'registration_ack':
      return zh
        ? {
            subject: `【李Sir教室】已收到您的課程報名申請（參考編號：${ref}）`,
            text: `${data.guardianName ?? '家長'}您好：\n\n感謝您為 ${data.studentName ?? '學生'} 報讀「${course}」。\n您的報名參考編號為：${ref}。\n\n請按頁面指示以轉數快（FPS）、AlipayHK 或 WeChat Pay 完成付款，並上載付款收據以便教室管理員進行人手核實。\n\n此致\n李Sir教室 Li Sir Classroom`,
          }
        : {
            subject: `[Li Sir Classroom] Registration Received (Ref: ${ref})`,
            text: `Dear ${data.guardianName ?? 'Parent/Guardian'},\n\nThank you for registering ${data.studentName ?? 'your student'} for "${course}".\nYour Registration Reference Number is: ${ref}.\n\nPlease complete manual payment via FPS, AlipayHK, or WeChat Pay as instructed and upload your payment receipt for administrator verification.\n\nRegards,\nLi Sir Classroom 李Sir教室`,
          };

    case 'welcome':
      return zh
        ? {
            subject: `【李Sir教室】歡迎加入李Sir教室面授課堂`,
            text: `${data.guardianName ?? '家長'}您好：\n\n歡迎 ${data.studentName ?? '同學'} 報讀李Sir教室實體面授課堂。如對課堂安排有任何查詢，歡迎隨時聯絡我們。\n\n李Sir教室 Li Sir Classroom`,
          }
        : {
            subject: `[Li Sir Classroom] Welcome to Li Sir Classroom`,
            text: `Dear ${data.guardianName ?? 'Parent/Guardian'},\n\nWelcome to Li Sir Classroom! We look forward to supporting ${data.studentName ?? 'your student'} in our face-to-face lessons.\n\nRegards,\nLi Sir Classroom`,
          };

    case 'receipt_ack':
      return zh
        ? {
            subject: `【李Sir教室】已收到付款收據（參考編號：${ref}）`,
            text: `${data.guardianName ?? '家長'}您好：\n\n我們已收到報名編號 ${ref}（${course}）之付款收據。教室管理員將盡快核實款項，核實完成後會再通知您。\n\n李Sir教室 Li Sir Classroom`,
          }
        : {
            subject: `[Li Sir Classroom] Payment Receipt Received (Ref: ${ref})`,
            text: `Dear ${data.guardianName ?? 'Parent/Guardian'},\n\nWe have received the payment receipt for registration ${ref} (${course}). The centre administrator will review and verify the payment manually.\n\nRegards,\nLi Sir Classroom`,
          };

    case 'payment_confirm':
      return zh
        ? {
            subject: `【李Sir教室】付款核實成功・報名已確認（${ref}）`,
            text: `${data.guardianName ?? '家長'}您好：\n\n您的學費收據已獲核實，${data.studentName ?? '學生'}報讀「${course}」之名額現已正式確認。\n${data.remarks ? `備註：${data.remarks}\n` : ''}\n期待於課室見面。\n李Sir教室 Li Sir Classroom`,
          }
        : {
            subject: `[Li Sir Classroom] Payment Verified & Registration Confirmed (${ref})`,
            text: `Dear ${data.guardianName ?? 'Parent/Guardian'},\n\nYour payment receipt has been verified and ${data.studentName ?? 'your student'}'s seat in "${course}" is now confirmed.\n${data.remarks ? `Remarks: ${data.remarks}\n` : ''}\nWe look forward to seeing you in class.\nLi Sir Classroom`,
          };

    case 'payment_reject':
      return zh
        ? {
            subject: `【李Sir教室】付款收據未能核實・請重新跟進（${ref}）`,
            text: `${data.guardianName ?? '家長'}您好：\n\n有關報名編號 ${ref}（${course}）所提交之收據暫未能通過核實。\n原因／備註：${data.remarks || '請檢查收據清晰度或轉賬資料後重新上載。'}\n\n請憑參考編號重新上載正確收據，或聯絡教室查詢。\n李Sir教室 Li Sir Classroom`,
          }
        : {
            subject: `[Li Sir Classroom] Action Required: Payment Receipt Not Verified (${ref})`,
            text: `Dear ${data.guardianName ?? 'Parent/Guardian'},\n\nThe payment receipt submitted for registration ${ref} (${course}) could not be verified.\nReason/Remarks: ${data.remarks || 'Please verify the receipt details and re-upload a clear image or PDF.'}\n\nRegards,\nLi Sir Classroom`,
          };

    case 'owner_new_reg':
      return {
        subject: `[Admin Alert] New Registration ${ref} — ${course}`,
        text: `New registration submitted.\nReference: ${ref}\nCourse: ${course}\nStudent: ${data.studentName}\nGuardian: ${data.guardianName}\nRemarks: ${data.remarks || 'None'}`,
      };

    case 'owner_enquiry':
      return {
        subject: `[Admin Alert] New Website Enquiry: ${data.enquirySubject ?? ''}`,
        text: `From: ${data.senderName} <${data.senderEmail}>\nSubject: ${data.enquirySubject}\n\nMessage:\n${data.enquiryMessage}`,
      };

    case 'schedule_change':
      return zh
        ? {
            subject: `【李Sir教室】課堂時間／地點調動通知：${course}`,
            text: `${data.guardianName ?? '家長'}您好：\n\n「${course}」之課堂安排有所更新。\n最新時間：${data.sessionTime ?? ''}\n地點：${data.venue ?? ''}\n${data.remarks ? `說明：${data.remarks}\n` : ''}\n如有疑問歡迎聯絡我們。\n李Sir教室 Li Sir Classroom`,
          }
        : {
            subject: `[Li Sir Classroom] Class Schedule Update: ${course}`,
            text: `Dear ${data.guardianName ?? 'Parent/Guardian'},\n\nPlease note an update to the schedule for "${course}".\nUpdated Time: ${data.sessionTime ?? ''}\nVenue: ${data.venue ?? ''}\n${data.remarks ? `Notes: ${data.remarks}\n` : ''}\nRegards,\nLi Sir Classroom`,
          };

    case 'class_reminder':
      return zh
        ? {
            subject: `【李Sir教室】上課提示：${course}`,
            text: `${data.guardianName ?? '家長'}您好：\n\n溫馨提示，${data.studentName ?? '同學'}報讀之「${course}」即將上課。\n時間：${data.sessionTime ?? ''}\n地點：${data.venue ?? ''}\n\n請準時到達教室。\n李Sir教室 Li Sir Classroom`,
          }
        : {
            subject: `[Li Sir Classroom] Upcoming Class Reminder: ${course}`,
            text: `Dear ${data.guardianName ?? 'Parent/Guardian'},\n\nThis is a reminder that ${data.studentName ?? 'your student'}'s lesson for "${course}" is coming up.\nTime: ${data.sessionTime ?? ''}\nVenue: ${data.venue ?? ''}\n\nRegards,\nLi Sir Classroom`,
          };

    case 'payment_deadline_reminder':
      return zh
        ? {
            subject: `【李Sir教室】付款限期提示（參考編號：${ref}）`,
            text: `${data.guardianName ?? '家長'}您好：\n\n報名編號 ${ref}（${course}）尚未收到已核實之付款收據。請於付款限期前完成轉賬並上載收據以保留學位。\n\n李Sir教室 Li Sir Classroom`,
          }
        : {
            subject: `[Li Sir Classroom] Payment Deadline Reminder (Ref: ${ref})`,
            text: `Dear ${data.guardianName ?? 'Parent/Guardian'},\n\nYour registration ${ref} for "${course}" is still awaiting a payment receipt. Please upload your receipt before the payment deadline to secure the seat.\n\nRegards,\nLi Sir Classroom`,
          };

    case 'special_course_announcement':
      return zh
        ? {
            subject: `【李Sir教室特別課程消息】${data.announcementTitle ?? ''}`,
            text: `${data.announcementTitle ?? ''}\n\n${data.announcementBody ?? ''}\n\n李Sir教室 Li Sir Classroom`,
          }
        : {
            subject: `[Li Sir Classroom Special Course] ${data.announcementTitle ?? ''}`,
            text: `${data.announcementTitle ?? ''}\n\n${data.announcementBody ?? ''}\n\nLi Sir Classroom`,
          };
  }
}

export async function dispatchEmail(
  db: D1Database,
  env: WorkerEnv,
  params: {
    to: string;
    templateKey: EmailTemplateKey;
    language: Language;
    payload: EmailTemplatePayload;
    relatedEntityType?: string;
    relatedEntityId?: string;
  },
): Promise<{status: 'sent' | 'logged_unconfigured' | 'failed'; reason?: string}> {
  const {subject, text} = renderBilingualEmail(params.templateKey, params.language, params.payload);
  const provider = env.EMAIL_PROVIDER?.trim() ?? '';
  const fromEmail = env.EMAIL_FROM_ADDRESS?.trim() ?? '';
  const fromName = env.EMAIL_FROM_NAME?.trim() || 'Li Sir Classroom';
  const apiToken = env.EMAIL_API_TOKEN?.trim() ?? '';

  let status: 'sent' | 'logged_unconfigured' | 'failed' = 'logged_unconfigured';
  let errorMessage = '';

  if (!provider || !fromEmail || !apiToken) {
    status = 'logged_unconfigured';
    errorMessage =
      'Email sending service is not configured (set EMAIL_PROVIDER, EMAIL_FROM_ADDRESS, and EMAIL_API_TOKEN in Cloudflare secrets). Logged without sending.';
  } else if (provider === 'resend') {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: `${fromName} <${fromEmail}>`,
          to: [params.to],
          subject,
          text,
        }),
      });
      if (resp.ok) {
        status = 'sent';
      } else {
        status = 'failed';
        errorMessage = `Email provider HTTP ${resp.status}`;
      }
    } catch (err) {
      status = 'failed';
      errorMessage = err instanceof Error ? err.message : 'Email network failure';
    }
  } else if (provider === 'cloudflare_email') {
    // Cloudflare Email Service REST / binding bridge when configured
    try {
      const resp = await fetch('https://api.mailchannels.net/tx/v1/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Api-Key': apiToken,
        },
        body: JSON.stringify({
          personalizations: [{to: [{email: params.to}]}],
          from: {email: fromEmail, name: fromName},
          subject,
          content: [{type: 'text/plain', value: text}],
        }),
      });
      if (resp.ok) {
        status = 'sent';
      } else {
        status = 'failed';
        errorMessage = `Cloudflare Email HTTP ${resp.status}`;
      }
    } catch (err) {
      status = 'failed';
      errorMessage = err instanceof Error ? err.message : 'Cloudflare Email failure';
    }
  } else {
    status = 'logged_unconfigured';
    errorMessage = `Unsupported EMAIL_PROVIDER "${provider}". Logged safely.`;
  }

  await db
    .prepare(
      `INSERT INTO email_logs (id, recipient_email, template_key, language, subject, status, provider, error_message, related_entity_type, related_entity_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      `eml_${crypto.randomUUID()}`,
      params.to,
      params.templateKey,
      params.language,
      subject,
      status,
      provider || 'unconfigured',
      errorMessage,
      params.relatedEntityType ?? '',
      params.relatedEntityId ?? '',
    )
    .run();

  return {status, reason: errorMessage || undefined};
}
