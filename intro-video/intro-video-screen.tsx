"use client";

import { useCallback, useEffect, useState } from "react";

import { type FilmFormat, type Job, forgetFormatJob, readJobId, saveFormatJob } from "@/lib/video-job";

import { FormatSwitch } from "./format-switch";
import { JobVideo } from "./job-video";
import { StoryPlayer } from "./story-player";

// Profile already saved (Jodi AI's "Review & save" made a video job): show the
// backend's video, with a 2D / 3D switch under it. Otherwise our own story
// preview, as before.
export function IntroVideoScreen({ nextHref }: { nextHref: string }) {
  const [jobId, setJobId] = useState<string | null | undefined>(undefined);
  const [format, setFormat] = useState<FilmFormat | null>(null);
  const [profileId, setProfileId] = useState<string | null>(null);
  useEffect(() => setJobId(readJobId()), []);

  const onJob = useCallback((job: Job) => {
    if (job.profile_id) setProfileId(job.profile_id);
    if (job.film_format === "2d" || job.film_format === "3d") {
      setFormat(job.film_format);
      // a failed video isn't remembered, so picking its format offers to make it again
      if (job.status === "failed") forgetFormatJob(job.film_format, job.job_id);
      else saveFormatJob(job.film_format, job.job_id);
    }
  }, []);

  const switchTo = useCallback((id: string) => {
    setFormat(null); // known again once the new job loads
    setJobId(id);
  }, []);

  if (jobId === undefined) return null;
  // the profile is saved, so register/3 is skipped
  if (jobId) {
    return (
      <JobVideo
        key={jobId}
        jobId={jobId}
        nextHref="/done"
        onJob={onJob}
        switcher={<FormatSwitch current={format} profileId={profileId} onSwitch={switchTo} />}
      />
    );
  }
  return <StoryPlayer nextHref={nextHref} />;
}
