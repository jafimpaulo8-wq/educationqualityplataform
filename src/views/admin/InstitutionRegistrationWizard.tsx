import React from 'react';
import { useApp } from '../../context/AppContext';
import { InstitutionOnboardingQuestionnaire } from '../../components/onboarding/InstitutionOnboardingQuestionnaire';

export const InstitutionRegistrationWizard: React.FC = () => {
  const { navigate, firebaseUser } = useApp();

  return (
    <InstitutionOnboardingQuestionnaire
      mode="super_admin"
      userEmail={firebaseUser?.email || undefined}
      userName={firebaseUser?.displayName || undefined}
      userUid={firebaseUser?.uid || undefined}
      emailVerified={true}
      onCompleted={({ institution }) => {
        navigate('centro_dashboard', { centerId: institution.code });
      }}
      onCancel={() => navigate('admin_dashboard')}
    />
  );
};
