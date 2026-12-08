export function industryKey(name: string) {
  return name.toLowerCase().replace(/\band\b|&/g,'').replace(/[^a-z0-9]/g,'')
}

