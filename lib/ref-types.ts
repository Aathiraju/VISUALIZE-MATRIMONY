export type RefItem = { id: number; name: string };

export type HeightSectionKey = "belowAverage" | "average" | "aboveAverage" | "tall";
export type HeightGroup = { label: HeightSectionKey; items: RefItem[] };

export type PopularOtherKey = "popular" | "other";
export type MotherTongueSectionKey = PopularOtherKey;
export type ReligionSectionKey = PopularOtherKey;
export type StateSectionKey = PopularOtherKey;
export type DistrictSectionKey = PopularOtherKey;
export type CasteSectionKey = PopularOtherKey;

export type MotherTongueGroup = { label: MotherTongueSectionKey; items: RefItem[] };
export type ReligionGroup = { label: ReligionSectionKey; items: RefItem[] };
export type StateGroup = { label: StateSectionKey; items: RefItem[] };
export type DistrictGroup = { label: DistrictSectionKey; items: RefItem[] };
export type CasteGroup = { label: CasteSectionKey; items: RefItem[] };

export type RefData = {
  religionGroups: ReligionGroup[];
  motherTongueGroups: MotherTongueGroup[];
  heightGroups: HeightGroup[];
  educations: RefItem[];
  occupations: RefItem[];
  incomes: RefItem[];
  maritalStatuses: RefItem[];
  profileCreatedBy: RefItem[];
  eatingHabits: RefItem[];
  dobDates: RefItem[];
  dobMonths: RefItem[];
  dobYears: RefItem[];
  stateGroups: StateGroup[];
};
