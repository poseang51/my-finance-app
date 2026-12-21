import { RouterProvider } from 'react-router'
import { router } from './router'

// App only connects the router. Each page lives in src/pages/.
function App() {
  return <RouterProvider router={router} />
}

export default App