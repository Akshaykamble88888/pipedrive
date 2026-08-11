import "dotenv/config";
import inputData from "./mappings/inputData.json";
import mappings from "./mappings/mappings.json";
import process from "process";
interface Mapping {
  pipedriveKey: string;
  inputKey: string;
}
interface PipedrivePerson {
  id: number;
  name: string;
  email?: string;
  phone?: string;
  emails?: Array<{
    value: string;
    primary?: boolean;
    label?: string;
  }>;
  phones?: Array<{
    value: string;
    primary?: boolean;
    label?: string;
  }>;
}
interface PersonSearchResponse {
  success: boolean;
  data?: {
    items: Array<{
      item: PipedrivePerson;
      result_score: number;
    }>;
  };
  error?: string;
}
function getNestedValue(
  object: Record<string, unknown>,
  path: string
): unknown {
  return path.split(".").reduce<unknown>(
    (current, key) => {
      if (
        current !== null &&
        typeof current === "object" &&
        key in (current as Record<string, unknown>)
  ) {
        return (
          current as Record<string, unknown>
        )[key];
    }
      return undefined;
},
    object
  );
}
function normalizePersonPayload(
  payload: Record<string, unknown>
): Record<string, unknown> {
  const normalized: Record<string, unknown> = {
    ...payload
  };
  if ("email" in normalized) {
    const email = normalized.email;
    delete normalized.email;
    if (
      email !== undefined &&
      email !== null &&
      String(email).trim() !== ""
    ) {
      normalized.emails = [
        {
          value: String(email).trim(),
          primary: true,
          label: "work"
        }
     ];
    }
  }
  if ("phone" in normalized) {
    const phone = normalized.phone;
    delete normalized.phone;
    if (
      phone !== undefined &&
      phone !== null &&
      String(phone).trim() !== ""
) {
 normalized.phones = [
        {
          value: String(phone).trim(),
          primary: true,
          label: "work"
        }
      ];
    }
  }
  return normalized;
}
function buildPersonPayload(
  data: Record<string, unknown>,
  fieldMappings: Mapping[]
): Record<string, unknown> {
  const person: Record<string, unknown> = {};
  for (const mapping of fieldMappings) {
    const value = getNestedValue(
      data,
      mapping.inputKey
    );
    if (
      value === undefined ||
      value === null
    ) {
      continue;
    }
    if (
      typeof value === "string" &&
      value.trim() === ""
    ) {
      continue;
    }
    person[mapping.pipedriveKey] = value;
  }
  return normalizePersonPayload(person);
}
function getPipedriveUrl(
  path: string
): string {
  const domain =
    process.env.PIPEDRIVE_COMPANY_DOMAIN;
  const apiKey =
    process.env.PIPEDRIVE_API_KEY;
  if (!domain) {
    throw new Error(
      "PIPEDRIVE_COMPANY_DOMAIN is missing"
    );
  }
  if (!apiKey) {
    throw new Error(
      "PIPEDRIVE_API_KEY is missing"
    );
  }

  const url = new URL(
    `https://${domain}.pipedrive.com/api/v2${path}`
  );
  url.searchParams.set(
    "api_token",
    apiKey
  );
  return url.toString();
}
async function findPersonByName(
  name: string
): Promise<PipedrivePerson | null> {
  const params = new URLSearchParams({
    term: name,
    fields: "name",
    exact_match: "true",
    limit: "100"
  });
  const url = getPipedriveUrl(
    `/persons/search?${params.toString()}`
  );
  const response = await fetch(url);
  if (response.status === 401) {
    throw new Error(
      "Pipedrive authentication failed. Check PIPEDRIVE_API_KEY."
    );
 }
  if (response.status === 403) {
    throw new Error(
      "Pipedrive permission denied."
    );
  }

  if (response.status === 429) {
    throw new Error(
      "Pipedrive rate limit exceeded."
);
 }
  if (!response.ok) {
    throw new Error(
      `Pipedrive search failed. HTTP ${response.status}`
    );
  }
  const result =
    await response.json() as PersonSearchResponse;
  if (!result.success) {
    throw new Error(
      result.error ??
      "Pipedrive person search failed."
);
  }
  const items =
    result.data?.items ?? [];
  if (items.length === 0) {
    return null;
}
  return items[0].item;
}
async function updatePerson(
  personId: number,
  payload: Record<string, unknown>
): Promise<PipedrivePerson> {
  const url = getPipedriveUrl(
    `/persons/${personId}`
  );
  const response = await fetch(url, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });
  if (response.status === 401) {
    throw new Error(
      "Pipedrive authentication failed. Check PIPEDRIVE_API_KEY."
    );
  }
  if (response.status === 403) {
    throw new Error(
      "Pipedrive permission denied."
    );
  }
  if (response.status === 404) {
    throw new Error(
      `Pipedrive person with ID ${personId} was not found.`
    );
  }
  if (response.status === 429) {
    throw new Error(
      "Pipedrive rate limit exceeded."
    );
  }
  if (!response.ok) {
    throw new Error(
      `Pipedrive update failed. HTTP ${response.status}`
    );
 }
  const result =
    await response.json() as {
      success: boolean;
      data?: PipedrivePerson;
      error?: string;
    };
  if (
    !result.success ||
    !result.data
  ) {
    throw new Error(
      result.error ??
      "Pipedrive person update failed."
    );
  }
  return result.data;
}
async function createPerson(
  payload: Record<string, unknown>
): Promise<PipedrivePerson> {
  const url =
    getPipedriveUrl("/persons");
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });
  if (response.status === 401) {
    throw new Error(
      "Pipedrive authentication failed. Check PIPEDRIVE_API_KEY."
    );
  }
  if (response.status === 403) {
    throw new Error(
      "Pipedrive permission denied."
    );
  }
  if (response.status === 429) {
    throw new Error(
      "Pipedrive rate limit exceeded."
    );
  }
  if (!response.ok) {
    throw new Error(
      `Pipedrive create failed. HTTP ${response.status}`
    );
  }
  const result =
    await response.json() as {
      success: boolean;
      data?: PipedrivePerson;
      error?: string;
    };
  if (
    !result.success ||
    !result.data
  ) {
    throw new Error(
      result.error ??
      "Pipedrive person creation failed."
    );
  }
  return result.data;
}
async function syncPdPerson(): Promise<PipedrivePerson> {
  const fieldMappings =
    mappings as Mapping[];
  const data =
    inputData as Record<string, unknown>;
  if (
    !Array.isArray(fieldMappings) ||
    fieldMappings.length === 0
  ) {
    throw new Error(
      "mappings.json must contain at least one mapping."
    );
  }
  const nameMapping =
    fieldMappings.find(
      (mapping) =>
        mapping.pipedriveKey === "name"
    );
  if (!nameMapping) {
    throw new Error(
      'mappings.json must contain a mapping for "name".'
    );
  }
  const personName =
    getNestedValue(
      data,
      nameMapping.inputKey
    );
  if (
    personName === undefined ||
    personName === null ||
    String(personName).trim() === ""
  ) {
    throw new Error(
      `The mapped name field "${nameMapping.inputKey}" is missing or empty.`
    );
  }
  const personPayload =
    buildPersonPayload(
      data,
      fieldMappings
    );
  const name =
    String(personName).trim();

  console.log(
    `Searching Pipedrive for person: "${name}"`
  );
  const existingPerson =
    await findPersonByName(name);
  if (existingPerson) {
    console.log(
      `Existing person found. ID: ${existingPerson.id}`
    );
    const updatedPerson =
      await updatePerson(
        existingPerson.id,
        personPayload
    );
    console.log(
      "Person updated successfully."
    );
    return updatedPerson;
  }
  console.log(
    "Person not found. Creating new person..."
  );
  const newPerson =
    await createPerson(
      personPayload
    );
  console.log(
    `Person created successfully. ID: ${newPerson.id}`
  );
  return newPerson;
}
syncPdPerson()
  .then((person) => {
    console.log(
      "Synchronization completed successfully:"
    );
    console.log(
      JSON.stringify(
        person,
        null,
        2
      )
    );
  })
  .catch((error: unknown) => {
    if (error instanceof Error) {
      console.error(
        `Synchronization failed: ${error.message}`
      );
    } else {
      console.error(
        "Synchronization failed with an unknown error."
      );
  }
    process.exitCode = 1;
 });