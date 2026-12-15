import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { ArrowLeft, Construction, ShieldAlert, Layers } from 'lucide-react';
import { apiClient, ApiError } from '@/api/client';
import { useOrg } from '@/api/OrgContext';

export interface ModulePlaceholderProps {
  moduleName: string;
  moduleKey?: string;
  scheduledPhase: string;
  prerequisites: string;
  description: string;
  backHref?: string;
}

export function ModulePlaceholderPage({
  moduleName,
  moduleKey,
  description,
  backHref = '/app',
}: ModulePlaceholderProps) {
  const { orgId } = useParams<{ orgId: string }>();
  const { activeOrg } = useOrg();
  const effectiveOrgId = orgId && orgId !== 'default' ? orgId : activeOrg?.id;

  const [entitlementStatus, setEntitlementStatus] = useState<{
    isChecked: boolean;
    isDisabled: boolean;
    errorCode?: string;
    message?: string;
  }>({
    isChecked: false,
    isDisabled: false,
  });

  useEffect(() => {
    if (!effectiveOrgId || !moduleKey) {
      setEntitlementStatus({ isChecked: true, isDisabled: false });
      return;
    }

    let isMounted = true;
    apiClient(`/organisations/${effectiveOrgId}/${moduleKey}`)
      .then(() => {
        if (isMounted) {
          setEntitlementStatus({ isChecked: true, isDisabled: false });
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        if (err instanceof ApiError && err.statusCode === 403) {
          setEntitlementStatus({
            isChecked: true,
            isDisabled: true,
            errorCode: err.code,
            message: err.message,
          });
        } else {
          setEntitlementStatus({ isChecked: true, isDisabled: false });
        }
      });

    return () => {
      isMounted = false;
    };
  }, [effectiveOrgId, moduleKey]);

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: 'Workspace', href: '/app' },
          { label: moduleName },
        ]}
      />

      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{moduleName}</h1>
            {entitlementStatus.isDisabled ? (
              <Badge variant="danger">Unavailable</Badge>
            ) : (
              <Badge variant="brand">Coming soon</Badge>
            )}
          </div>
        </div>
        <Link to={backHref}>
          <Button variant="outline" size="sm" className="gap-1.5">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </Button>
        </Link>
      </div>

      {entitlementStatus.isDisabled && (
        <Alert variant="warning" title="This workspace tool is unavailable">
          <div className="space-y-2 mt-1">
            <p>
              {entitlementStatus.message ||
                'This tool is turned off for your organisation. Ask a workspace owner to enable it.'}
            </p>
            {effectiveOrgId && (
              <Link
                to={`/app/organisations/${effectiveOrgId}/modules`}
                className="inline-flex items-center gap-1.5 font-semibold text-amber-900 underline hover:no-underline text-xs"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Manage workspace tools</span>
              </Link>
            )}
          </div>
        </Alert>
      )}

      <Card className="border-dashed border-slate-300">
        <CardHeader className="text-center py-10 space-y-3">
          <div className="mx-auto h-12 w-12 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500">
            {entitlementStatus.isDisabled ? (
              <ShieldAlert className="h-6 w-6 text-amber-600" />
            ) : (
              <Construction className="h-6 w-6 text-slate-600" />
            )}
          </div>
          <CardTitle className="text-lg">
            {entitlementStatus.isDisabled
              ? `${moduleName} is unavailable`
              : `${moduleName} is coming soon`}
          </CardTitle>
          <CardDescription className="max-w-md mx-auto leading-relaxed">
            {entitlementStatus.isDisabled
              ? 'A workspace owner can turn this tool on without losing existing work.'
              : description}
          </CardDescription>
        </CardHeader>
        <CardContent className="border-t border-border bg-slate-50 p-6 rounded-b-lg text-sm text-slate-600">
          {entitlementStatus.isDisabled ? 'Your existing work stays saved while this tool is turned off.' : 'We will make this tool available here when it is ready.'}
        </CardContent>
      </Card>
    </div>
  );
}
