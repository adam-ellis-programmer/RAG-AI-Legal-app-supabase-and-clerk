// app/app/settings/page.tsx
import { notFound } from 'next/navigation'
import { isDemoOrg } from '@/lib/demo'
import { auth, clerkClient } from '@clerk/nextjs/server' // add clerkClient to the existing import
import {
  getChatPreviewLength,
  getFirmDetails,
  getFirmFormat,
} from '@/lib/firm-settings'
import { FirmDetailsForm } from '@/components/FirmDetailsForm'

import { FirmSettingsForm } from '@/components/FirmSettingsForm'
import { ThemePicker } from '@/components/ThemePicker'
import { Notice } from '@/components/Notice'

import { LogoUpload } from '@/components/LogoUpload'
import { hasFirmLogo } from '@/lib/storage'

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>
}) {
  const { orgId, orgRole } = await auth()
  if (!orgId) notFound()

  const clerk = await clerkClient()
  const [fmt, chatPreviewLength, hasLogo, details, org, sp] = await Promise.all(
    [
      getFirmFormat(orgId),
      getChatPreviewLength(orgId),
      hasFirmLogo(orgId),
      getFirmDetails(orgId),
      clerk.organizations.getOrganization({ organizationId: orgId }),
      searchParams,
    ],
  )

  const canEdit = orgRole === 'org:admin' && !isDemoOrg(orgId)

  return (
    <main className='mx-auto max-w-3xl px-6 py-10'>
      <h1 className='font-serif text-2xl text-slate-900'>Firm settings</h1>
      <p className='mt-1 text-sm text-slate-500'>
        Your own preferences, and settings for your whole firm.
      </p>
      {sp.saved === '1' && (
        <Notice tone='success' className='mt-4'>
          Settings saved.
        </Notice>
      )}

      <section className='mt-8 rounded-xl border border-slate-200 p-5'>
        <h2 className='text-sm font-semibold text-slate-700'>Firm logo</h2>
        <p className='mb-4 mt-1 text-xs text-slate-500'>
          Shown on your invoices. Use your official logo, ideally on a white or
          transparent background.
        </p>
        <LogoUpload initialHasLogo={hasLogo} canEdit={canEdit} />
      </section>

      <section className='mt-8 rounded-xl border border-slate-200 p-5'>
        <h2 className='text-sm font-semibold text-slate-700'>Firm details</h2>
        <p className='mb-4 mt-1 text-xs text-slate-500'>
          Printed on your invoices. All optional: add what you&apos;d like
          clients to see.
        </p>
        <FirmDetailsForm
          details={details}
          orgName={org.name}
          canEdit={canEdit}
        />
      </section>

      <section className='mt-8 rounded-xl border border-slate-200 p-5'>
        <h2 className='mb-4 text-sm font-semibold text-slate-700'>
          Firm-wide settings
        </h2>
        <FirmSettingsForm
          initial={{ ...fmt, chatPreviewLength }}
          canEdit={canEdit}
        />
      </section>

      <section className='mt-8 rounded-xl border border-slate-200 p-5'>
        <h2 className='text-sm font-semibold text-slate-700'>Appearance</h2>
        <p className='mb-4 mt-1 text-xs text-slate-500'>
          Just for you, on this device.
        </p>
        <ThemePicker />
      </section>
    </main>
  )
}
