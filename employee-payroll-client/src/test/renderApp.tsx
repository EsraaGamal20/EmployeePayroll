import { act, render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import App from '../App.tsx'

/** Opens the app at an address and gives access to its navigation. */
export function renderApp(address: string) {
  const router = createMemoryRouter([{ path: '*', element: <App /> }], { initialEntries: [address] })
  render(<RouterProvider router={router} />)

  return {
    address: () => router.state.location.pathname + router.state.location.search,
    navigationState: () => router.state.location.state as unknown,
    goBack: () => act(() => router.navigate(-1)),
    goForward: () => act(() => router.navigate(1)),
  }
}
