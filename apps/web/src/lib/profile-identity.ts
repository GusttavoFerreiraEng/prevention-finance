export type ProfileIdentity = {
  email: string;
  name?: string | null;
  givenName?: string | null;
  displayName?: string | null;
};

// Só usa identificação que venha do perfil; o e-mail não é uma fonte de nome.
export function firstName(profile: ProfileIdentity | null): string | null {
  for (const value of [
    profile?.givenName,
    profile?.name,
    profile?.displayName,
  ]) {
    if (typeof value !== "string") continue;
    const name = value
      .replace(/[\u0000-\u001f\u007f]/g, " ")
      .trim()
      .split(/\s+/u)[0];
    if (
      name &&
      name.length <= 256 &&
      /\p{L}/u.test(name) &&
      !name.includes("@")
    )
      return name;
  }
  return null;
}
export function welcome(profile: ProfileIdentity | null): string {
  const name = firstName(profile);
  return name ? `Bem-vindo de volta, ${name}.` : "Bem-vindo de volta.";
}
