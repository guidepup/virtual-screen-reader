import { ARIAAttribute, ARIARole, roles } from "html-aria";
import { globalStatesAndProperties } from "../getRole";
import { hasAttributeLabelMapper } from "./mapAttributeNameAndValueToLabel";

const ignoreAttributesWithAccessibleValue = new Set(["aria-placeholder"]);

const nonSpecCompliantAttributeMap: Record<
  string,
  Record<string, boolean | number | string | null>
> = {
  listitem: { "aria-level": null },
  option: { "aria-selected": false },
};

const additionalSupportedAttributesMap: Record<string, string[]> = {
  combobox: ["aria-orientation"],
  menuitemcheckbox: ["aria-readonly"],
  menuitemradio: ["aria-readonly"],
};

type RoleAttributes = [string, string | null][];

const roleAttributesCache = new Map<
  string,
  {
    withAccessibleValue: RoleAttributes;
    withoutAccessibleValue: RoleAttributes;
  }
>();

function getRoleAttributes(role: string) {
  const cached = roleAttributesCache.get(role);

  if (cached) {
    return cached;
  }

  const {
    supported: supportedAttributes = [],
    defaultAttributeValues = {},
    prohibited: prohibitedAttributes = [],
  } = roles[role as ARIARole] ?? {};

  const implicitRoleAttributes = {
    ...defaultAttributeValues,
    ...nonSpecCompliantAttributeMap[role],
  };

  const uniqueAttributes = Array.from(
    new Set([
      ...Object.keys(implicitRoleAttributes),
      ...supportedAttributes,
      ...(additionalSupportedAttributesMap[role] ?? []),
      ...globalStatesAndProperties,
    ]),
  ).filter(
    (attribute) =>
      hasAttributeLabelMapper(attribute) &&
      !prohibitedAttributes.includes(attribute as ARIAAttribute),
  );

  const attributes = uniqueAttributes.map((attribute) => [
    attribute,
    attribute in implicitRoleAttributes &&
    implicitRoleAttributes[attribute] !== null
      ? implicitRoleAttributes[attribute].toString()
      : null,
  ]) as RoleAttributes;

  const withAccessibleValue = attributes.filter(
    ([attribute]) => !ignoreAttributesWithAccessibleValue.has(attribute),
  );

  const result = {
    withAccessibleValue,
    withoutAccessibleValue: attributes,
  };

  roleAttributesCache.set(role, result);

  return result;
}

export const getAttributesByRole = ({
  accessibleValue,
  role,
}: {
  accessibleValue: string;
  role: string;
}): RoleAttributes => {
  const attributes = getRoleAttributes(role);

  return accessibleValue
    ? attributes.withAccessibleValue
    : attributes.withoutAccessibleValue;
};
