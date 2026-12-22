import { CheckCircleIcon, MagnifyingGlassIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'

export const PrimitivesOverview = () => {
  const [query, setQuery] = useState('')
  const [region, setRegion] = useState<string | null>('apac')

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Primitif Desain Nadi Web</CardTitle>
          <CardDescription>
            Verifikasi kontras Biru Tailwind, tipografi IBM Plex, dan kontrol @base-ui/react.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" size="lg" onClick={() => setQuery('')}>
                <MagnifyingGlassIcon data-icon="inline-start" aria-hidden="true" />
                <span>Reset Filter</span>
              </Button>
              <Button type="button" variant="outline" size="lg" onClick={() => setRegion('apac')}>
                Standar Wilayah
              </Button>
              <Badge variant="default">
                <CheckCircleIcon data-icon="inline-start" aria-hidden="true" />
                <span>Aktif</span>
              </Badge>
              <Badge variant="secondary">Netral</Badge>
            </div>

            <Field>
              <FieldLabel htmlFor="story-query">Kata Kunci Layanan</FieldLabel>
              <Input
                id="story-query"
                name="serviceQuery"
                autoComplete="off"
                placeholder="Cari nama layanan…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <FieldDescription>
                Contoh kontrol input dengan fokus ring Biru Tailwind.
              </FieldDescription>
            </Field>

            <Field>
              <FieldLabel htmlFor="story-region">Wilayah Edge</FieldLabel>
              <Select value={region} onValueChange={setRegion}>
                <SelectTrigger id="story-region" name="edgeRegion">
                  <SelectValue placeholder="Pilih wilayah…" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>Wilayah Tersedia</SelectLabel>
                    <SelectItem value="apac">Asia Pasifik</SelectItem>
                    <SelectItem value="eu">Eropa Barat</SelectItem>
                    <SelectItem value="us">Amerika Utara</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>
    </div>
  )
}
