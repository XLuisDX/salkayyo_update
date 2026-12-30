/** The store's social profiles, linked from the footer, the contact page and the newsletter email. */
export const SOCIAL_PROFILES = [
  { name: 'Facebook', href: 'https://www.facebook.com/profile.php?id=61591775915995' },
  { name: 'Instagram', href: 'https://www.instagram.com/salkayyo_s.u.r.l/' },
  { name: 'TikTok', href: 'https://www.tiktok.com/@salkayyo_internacional' },
] as const

export type SocialNetwork = (typeof SOCIAL_PROFILES)[number]['name']
