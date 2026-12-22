import {
  AREA_DESCRIPTION_MAX_LENGTH,
  AREA_NAME_MAX_LENGTH,
} from "@drawdb/core";
import type { AreaPropsIssueCode } from "@drawdb/core";
import { t } from "./index.ts";

/**
 * The i18n key of the message of each rule the validation of an area breaks.
 *
 * The panel of the canvas and the areas tab of the side panel report the same
 * rules of the same draft, so the mapping lives here once instead of once per
 * panel.
 */
const AREA_ERROR_KEYS: Record<AreaPropsIssueCode, string> = {
  name_required: "area_error_name_required",
  name_too_long: "area_error_name_too_long",
  description_too_long: "area_error_description_too_long",
};

/** The limit each message reports, for the rules that report one. */
const AREA_ERROR_PARAMS: Partial<Record<AreaPropsIssueCode, { max: number }>> =
  {
    name_too_long: { max: AREA_NAME_MAX_LENGTH },
    description_too_long: { max: AREA_DESCRIPTION_MAX_LENGTH },
  };

/** The message of one rule the draft of an area breaks, translated. */
export function areaErrorMessage(code: AreaPropsIssueCode): string {
  return t(AREA_ERROR_KEYS[code], AREA_ERROR_PARAMS[code]);
}

/** The messages of the rules the draft of an area breaks, translated. */
export function areaErrorMessages(codes: readonly AreaPropsIssueCode[]): string {
  return codes.map(areaErrorMessage).join(" ");
}
