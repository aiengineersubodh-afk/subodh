import { EnrichedInternship, StudentProfile } from "@/types/database";

export interface OpportunityRecommendation {
  enriched: EnrichedInternship;
  score: number;
  matchReasons: string[];
}

export function computeOpportunityRecommendations(
  student: StudentProfile,
  opportunities: EnrichedInternship[],
  limit = 6
): OpportunityRecommendation[] {
  const studentSkills = new Set(
    (student.skills || []).map((s) => s.trim().toLowerCase())
  );
  const studentDomains = new Set(
    [
      student.domain_id,
      student.academic_domain_id,
      ...(student.preferred_domains || []),
    ]
      .filter(Boolean)
      .map((d) => d!.trim().toLowerCase())
  );

  const results: OpportunityRecommendation[] = [];

  for (const opp of opportunities) {
    if (opp.internship.status !== "Open") continue;

    let score = 0;
    const matchReasons: string[] = [];

    // 1. Domain match
    const oppDomain = opp.domain?.id?.toLowerCase();
    const oppDomainSlug = opp.domain?.slug?.toLowerCase();
    const oppDomainName = opp.domain?.name?.toLowerCase();

    const domainMatched = [oppDomain, oppDomainSlug, oppDomainName].some((d) =>
      d ? studentDomains.has(d) : false
    );

    if (domainMatched) {
      score += 35;
      matchReasons.push(`Matches your focus domain (${opp.domain?.name})`);
    }

    // 2. Skill overlap
    const reqSkills = opp.internship.required_skills || [];
    let matchedSkillCount = 0;
    const matchedSkillNames: string[] = [];

    for (const skill of reqSkills) {
      if (studentSkills.has(skill.trim().toLowerCase())) {
        matchedSkillCount++;
        matchedSkillNames.push(skill);
      }
    }

    if (matchedSkillCount > 0) {
      const skillScore = Math.min(matchedSkillCount * 12, 40);
      score += skillScore;
      matchReasons.push(
        `Skills overlap: ${matchedSkillNames.slice(0, 3).join(", ")}`
      );
    }

    // 3. Supervisor Credibility Bonus
    if (opp.scholar?.verification_status === "approved") {
      score += 15;
      matchReasons.push("Verified PhD Scholar supervisor");
    }

    // 4. Active deadline
    const deadlineTime = new Date(opp.internship.application_deadline).getTime();
    if (!isNaN(deadlineTime) && deadlineTime > Date.now()) {
      score += 10;
    }

    results.push({
      enriched: opp,
      score,
      matchReasons: matchReasons.length > 0 ? matchReasons : ["Recommended research opportunity"],
    });
  }

  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}
