/** Hebrew texts of the messages the app sends. Pure functions, safe to use anywhere. */

/**
 * Wraps text (a file name, an address) in Unicode direction isolates so that, inside a
 * Hebrew sentence, "טופס חתום.pdf" is not displayed as "pdf.טופס חתום".
 */
export function isolate(text: string): string {
  return `\u2068${text}\u2069`;
}

export interface RequestMessageInput {
  consultantName: string;
  role: string;
  formTitle: string;
  projectName: string;
  projectAddress: string;
  senderName: string;
  link: string;
  ref: string;
  reminder: boolean;
  hasAttachment?: boolean;
}

export function formLabel(formTitle: string, role: string): string {
  const title = formTitle.trim();
  if (title) return title;
  return role.trim() ? `טופס ${role.trim()}` : "הטופס";
}

export function projectLabel(name: string, address: string): string {
  return address.trim() ? `${name} (${address.trim()})` : name;
}

function greetingName(input: RequestMessageInput): string {
  return input.consultantName.trim() || input.role.trim() || "";
}

function greeting(input: RequestMessageInput): string {
  const name = greetingName(input);
  return name ? `שלום ${name},` : "שלום,";
}

function mainLine(input: RequestMessageInput): string {
  const form = formLabel(input.formTitle, input.role);
  const project = projectLabel(input.projectName, input.projectAddress);
  return input.reminder
    ? `תזכורת: טרם התקבל ממך ${form} חתום עבור הפרויקט ${project}, לצורך קבלת טופס 4.`
    : `מצורף לחתימתך ${form} עבור הפרויקט ${project}, לצורך קבלת טופס 4.`;
}

/** Plain text for WhatsApp (used in semi-automatic mode and for copying). */
export function whatsappText(input: RequestMessageInput): string {
  return [
    greeting(input),
    mainLine(input),
    "",
    "להורדת הטופס ולהעלאת הטופס החתום:",
    input.link,
    "",
    "אפשר גם להחזיר את הטופס החתום בתשובה להודעה זו.",
    "תודה,",
    input.senderName,
  ].join("\n");
}

/** Values for the {{1}}..{{4}} placeholders of the approved WhatsApp templates. */
export function whatsappTemplateParams(input: RequestMessageInput): string[] {
  return [
    greetingName(input) || "שלום",
    formLabel(input.formTitle, input.role),
    projectLabel(input.projectName, input.projectAddress),
    input.link,
  ];
}

export function emailSubject(input: RequestMessageInput): string {
  const form = formLabel(input.formTitle, input.role);
  const prefix = input.reminder ? "תזכורת: " : "";
  return `${prefix}בקשה לחתימה – ${form} – ${input.projectName} [T4-${input.ref}]`;
}

export function emailText(input: RequestMessageInput): string {
  return [
    greeting(input),
    "",
    mainLine(input),
    input.hasAttachment ? "הטופס מצורף למייל זה." : "",
    "",
    "להורדת הטופס ולהעלאת הטופס החתום:",
    input.link,
    "",
    "אפשר גם להשיב למייל זה ולצרף את הטופס החתום.",
    "",
    "תודה,",
    input.senderName,
  ]
    .filter((line, i, all) => !(line === "" && all[i - 1] === ""))
    .join("\n");
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function emailHtml(input: RequestMessageInput): string {
  const p = (text: string) => `<p style="margin:0 0 12px">${escapeHtml(text)}</p>`;
  return `<!doctype html>
<html lang="he" dir="rtl"><body style="margin:0;padding:24px;background:#f4f6f6">
<div dir="rtl" style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;padding:24px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#1f2937;text-align:right">
${p(greeting(input))}
${p(mainLine(input))}
${input.hasAttachment ? p("הטופס מצורף למייל זה.") : ""}
<p style="margin:20px 0"><a href="${escapeHtml(input.link)}" style="display:inline-block;background:#0f766e;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">להורדת הטופס ולהעלאת הטופס החתום</a></p>
${p("אפשר גם להשיב למייל זה ולצרף את הטופס החתום.")}
${p("תודה,")}
${p(input.senderName)}
</div></body></html>`;
}

export interface InspectorMessageInput {
  contactName: string;
  projectName?: string;
  projectAddress?: string;
  permitNumber?: string;
  senderName: string;
}

/** Starting text for contacting an authority employee (the user edits it before sending). */
export function inspectorText(input: InspectorMessageInput): string {
  const lines = [input.contactName.trim() ? `שלום ${input.contactName.trim()},` : "שלום,"];
  if (input.projectName) {
    const permit = input.permitNumber?.trim() ? `, היתר מס' ${input.permitNumber.trim()}` : "";
    lines.push(
      `אני פונה בעניין הפרויקט ${projectLabel(input.projectName, input.projectAddress ?? "")}${permit}, לצורך קבלת טופס 4.`,
    );
  } else {
    lines.push("אני פונה בעניין קבלת טופס 4.");
  }
  lines.push("אשמח לתאם ביקורת / לקבל עדכון על הסטטוס.", "", "תודה,", input.senderName);
  return lines.join("\n");
}
