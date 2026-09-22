import { z } from "zod";

// Shape of what Claude extracts from an authority's website. The same shape is
// stored (after the user reviews and approves it) as the authority's profile.
// Every field is required; an empty string means "not found on the website".

export const departmentSchema = z.object({
  name: z.string().describe("Name of the engineering department / local planning committee"),
  address: z.string(),
  receptionHours: z.string().describe("Public reception hours, as written on the website"),
  phone: z.string(),
  email: z.string(),
  website: z.string().describe("URL of the engineering department page"),
  notes: z.string(),
});

export const officeSchema = z.object({
  name: z.string().describe("Office or unit name, e.g. licensing, supervision, fire authority liaison"),
  address: z.string(),
  receptionHours: z.string(),
  phone: z.string(),
  email: z.string(),
  notes: z.string(),
  sourceUrl: z.string(),
});

export const contactSchema = z.object({
  name: z.string(),
  role: z.string(),
  department: z.string(),
  phone: z.string(),
  mobile: z.string(),
  email: z.string(),
  receptionHours: z.string(),
  area: z.string().describe("Neighborhood / area the person is responsible for, if listed"),
  isForm4Contact: z.boolean().describe("Handles occupancy approvals (Form 4 / אישור אכלוס / תעודת גמר)"),
  isBuildingInspector: z.boolean().describe("Building inspector (מפקח/ת בנייה)"),
  notes: z.string(),
  sourceUrl: z.string(),
});

export const requirementSchema = z.object({
  text: z.string(),
  sourceUrl: z.string(),
});

export const consultantTemplateSchema = z.object({
  role: z.string().describe("Consultant / signatory role in Hebrew, e.g. יועץ בטיחות אש"),
  formTitle: z.string().describe("Title of the form this consultant must sign"),
  formUrl: z.string().describe("Direct link to the form file (PDF/DOC) if published"),
  checklist: z.array(z.string()).describe("Items that must be completed before the consultant can sign"),
  basis: z
    .enum(["website", "general"])
    .describe("website = taken from the authority's website; general = common practice, not found on the site"),
  notes: z.string(),
  sourceUrl: z.string(),
});

export const formRefSchema = z.object({
  title: z.string(),
  url: z.string(),
  description: z.string(),
  consultantRole: z.string().describe("Which consultant signs it, empty if not consultant-specific"),
});

export const researchResultSchema = z.object({
  authorityName: z.string(),
  summary: z.string().describe("Short Hebrew summary of how the Form 4 process works at this authority"),
  department: departmentSchema,
  offices: z.array(officeSchema),
  contacts: z.array(contactSchema),
  generalRequirements: z.array(requirementSchema),
  consultants: z.array(consultantTemplateSchema),
  forms: z.array(formRefSchema),
  sources: z.array(z.string()),
  warnings: z.array(z.string()).describe("What could not be found or verified"),
});

export type Department = z.infer<typeof departmentSchema>;
export type Office = z.infer<typeof officeSchema>;
export type Contact = z.infer<typeof contactSchema>;
export type Requirement = z.infer<typeof requirementSchema>;
export type ConsultantTemplate = z.infer<typeof consultantTemplateSchema>;
export type FormRef = z.infer<typeof formRefSchema>;
export type ResearchResult = z.infer<typeof researchResultSchema>;

/** An approved research result is stored as the authority's profile. */
export type AuthorityProfile = ResearchResult;

export function emptyProfile(name = ""): AuthorityProfile {
  return {
    authorityName: name,
    summary: "",
    department: { name: "", address: "", receptionHours: "", phone: "", email: "", website: "", notes: "" },
    offices: [],
    contacts: [],
    generalRequirements: [],
    consultants: [],
    forms: [],
    sources: [],
    warnings: [],
  };
}

export function emptyContact(): Contact {
  return {
    name: "",
    role: "",
    department: "",
    phone: "",
    mobile: "",
    email: "",
    receptionHours: "",
    area: "",
    isForm4Contact: false,
    isBuildingInspector: false,
    notes: "",
    sourceUrl: "",
  };
}
