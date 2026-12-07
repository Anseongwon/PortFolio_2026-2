export type ProjectType = "team" | "personal";
export type ProjectFeature = { name: string; description?: string };

export type Project = {
  slug: string;
  title: string;
  summary: string;
  type?: ProjectType;
  status?: "completed" | "in-progress" | "maintenance";
  startedAt: string;
  endedAt?: string;
  period: string;
  learningTopic?: string;
  role: string;
  overview?: string;
  techStack: string[];
  features: string[];
  featureItems?: ProjectFeature[];
  learnings?: string;
  thumbnail?: string;
  lightThumbnail?: string;
  includeThumbnailInGallery?: boolean;
  gallery?: Array<{
    src: string;
    title: string;
    alt: string;
  }>;
  githubUrl?: string;
  demoUrl?: string;
  demoPending?: boolean;
  isPublic?: boolean;
  updatedAt?: string;
  architecture?: string;
  architectureImage?: string;
  featureDetails?: Record<string, string>;
};
