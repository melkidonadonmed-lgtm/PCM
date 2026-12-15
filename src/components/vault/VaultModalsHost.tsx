import React, { Suspense, useEffect } from "react";
import { useOptionalPatientsWorkspace } from "../../contexts/PatientsWorkspaceContext";
import type { DoctorUserProfile } from "../../services/cloud/cloudAuthService";
import { startVaultAutoSyncController } from "../../services/vault/vaultAutoSyncController";
import { ClinicSwitchConfirmModal } from "../patients/ClinicSwitchConfirmModal";
import { VaultSyncStatusPill } from "./VaultSyncStatusPill";

const VaultSetupUnlockModal = React.lazy(() =>
  import("./VaultSetupUnlockModal").then((m) => ({ default: m.VaultSetupUnlockModal })),
);

export const VaultModalsHost: React.FC<{ cloudUser: DoctorUserProfile | null }> = ({
  cloudUser,
}) => {
  const patientsWs = useOptionalPatientsWorkspace();
  const isOpen = Boolean(patientsWs?.vaultModalOpen);

  useEffect(() => {
    const reload = patientsWs?.reloadPatientsAndQueue;
    return startVaultAutoSyncController({
      onSyncCompleted: () => {
        if (reload) void reload();
      },
    });
  }, [patientsWs?.reloadPatientsAndQueue]);

  return (
    <>
      <ClinicSwitchConfirmModal />
      <VaultSyncStatusPill onClick={() => patientsWs?.setVaultModalOpen(true)} />
      {isOpen && patientsWs && (
        <Suspense fallback={null}>
          <VaultSetupUnlockModal
            isOpen={isOpen}
            onClose={() => patientsWs.setVaultModalOpen(false)}
            cloudUser={cloudUser}
          />
        </Suspense>
      )}
    </>
  );
};
