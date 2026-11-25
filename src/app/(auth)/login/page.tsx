import LoginPage from '@/app/components/auth/login'
import React, { Suspense } from 'react'

// LoginPage reads ?expired / ?suspended via useSearchParams, which needs a
// Suspense boundary or the route can't be prerendered.
const page = () => {
  return (
    <div>
      <Suspense>
        <LoginPage />
      </Suspense>
    </div>
  )
}

export default page
