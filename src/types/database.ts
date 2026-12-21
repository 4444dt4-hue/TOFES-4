/** טיפוסים של מסד הנתונים (תואם supabase/migrations/001_institutions_reviews.sql). */

export type InstitutionType = 'yeshiva' | 'ulpana';
export type GradeLevel = '9' | '10' | '11' | '12';
export type ModerationStatus = 'pending' | 'verified' | 'flagged' | 'hidden';
export type SchoolYearCode = '5787' | '5786' | '5785' | 'older';
export type ParentStatus = 'current' | 'moved' | 'graduate' | 'interviews_only';
export type ConfidenceLevel = 'none' | 'low' | 'medium' | 'high';

/** ערך תשובה: מזהה אפשרות, רשימת מזהים (בחירה מרובה), מספר (סולם) או טקסט חופשי. */
export type AnswerValue = string | string[] | number;
export type AnswersJson = Record<string, AnswerValue>;

export interface Institution {
  id: string;
  name: string;
  institution_type: InstitutionType;
  city: string;
  region: string | null;
  has_dormitory: boolean;
  claimed_5_units_policy: string | null;
  research_json: Record<string, unknown>;
  is_public: boolean;
  created_at: string;
}

export interface SurveySubmission {
  id: string;
  institution_id: string;
  school_year: SchoolYearCode | string;
  grade_level: GradeLevel;
  parent_status: ParentStatus | string;
  resident_city: string;
  is_anonymous: boolean;
  contact_name_opt: string | null;
  contact_phone_opt: string | null;
  contact_email_opt: string | null;
  answers_json: AnswersJson;
  questionnaire_version: string;
  moderation_status: ModerationStatus;
  quote_approved: boolean;
  created_at: string;
}

export interface InstitutionScorecard {
  institution_id: string;
  submissions_count: number;
  verified_count: number;
  low_confidence: boolean;
  confidence_level: ConfidenceLevel;
  x_promise_score: number | null;
  y_reality_score: number | null;
  xy_gap_score: number | null;
  stars: number | null;
  systemic_vs_staff_ratio: number | null;
  filtering_integrity_score: number | null;
  cost_transparency_score: number | null;
  academics_5u_reality_score: number | null;
  metric_scores: Record<string, number>;
  unverified_signal_count: number;
  scoring_config_version: string;
  computed_at: string;
}

/** תצוגה ציבורית: ללא שדות קשר, עיר מגורים והערות פרטיות. */
export interface PublicVerifiedReview {
  id: string;
  institution_id: string;
  school_year: string;
  grade_level: GradeLevel;
  parent_status: string;
  answers_json: AnswersJson;
  approved_quote: string | null;
  created_at: string;
}

type Insertable<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

export interface Database {
  public: {
    Tables: {
      institutions: {
        Row: Institution;
        Insert: Insertable<Institution, 'id' | 'created_at' | 'research_json' | 'is_public' | 'region' | 'claimed_5_units_policy' | 'has_dormitory'>;
        Update: Partial<Institution>;
      };
      survey_submissions: {
        Row: SurveySubmission;
        Insert: Insertable<
          SurveySubmission,
          | 'id'
          | 'created_at'
          | 'is_anonymous'
          | 'contact_name_opt'
          | 'contact_phone_opt'
          | 'contact_email_opt'
          | 'moderation_status'
          | 'quote_approved'
          | 'questionnaire_version'
        >;
        Update: Partial<SurveySubmission>;
      };
      institution_scorecards: {
        Row: InstitutionScorecard;
        Insert: InstitutionScorecard;
        Update: Partial<InstitutionScorecard>;
      };
    };
    Views: {
      public_verified_reviews: { Row: PublicVerifiedReview };
    };
  };
}
