export interface NoticeSection {
  id: string;
  title: string;
  content: string;
  subsections?: { title: string; content: string }[];
}

export interface LocalizedPrivacyNotice {
  locale: string;
  languageName: string;
  version: string;
  effectiveDate: string;
  lastUpdated: string;
  requiresReview?: boolean;
  reviewBannerText?: string;
  plainSummary: {
    title: string;
    description: string;
    items: { heading: string; detail: string }[];
  };
  sections: NoticeSection[];
  grievanceNotice: {
    title: string;
    description: string;
    officerLabel: string;
    emailLabel: string;
    slaLabel: string;
  };
}
