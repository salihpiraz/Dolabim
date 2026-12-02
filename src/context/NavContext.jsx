import React, { createContext, useContext, useState } from 'react'

const NavContext = createContext(null)

export function NavProvider({ children }) {
  const [tab, setTab] = useState('wardrobe')
  return (
    <NavContext.Provider value={{ tab, setTab }}>
      {children}
    </NavContext.Provider>
  )
}

export function useNav() {
  return useContext(NavContext)
}
