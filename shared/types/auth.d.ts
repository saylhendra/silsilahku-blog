declare module '#auth-utils' {
  interface User {
    id: string
    name: string
    role: 'admin' | 'member'
  }
}

export {}
