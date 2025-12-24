import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { User, Building, Mail, Phone, MapPin, FileText, Download, Save, CreditCard, Upload, Sparkles } from 'lucide-react';
import { generateCISPDF } from '../lib/cisPdfGenerator';

interface ProfileData {
  id?: string;
  user_id?: string;
  full_name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  postal_code: string;
  company_name: string;
  tax_id: string;
  passport_number: string;
  passport_country: string;
  passport_issue_date: string;
  passport_expiry_date: string;
  passport_place_of_birth: string;
  passport_image_url: string;
  address_australia: string;
  city_australia: string;
  postal_code_australia: string;
  address_germany: string;
  city_germany: string;
  postal_code_germany: string;
  company_germany: string;
  company_germany_registration: string;
}

interface BankAccount {
  account_holder: string;
  account_number: string;
  bic_swift: string;
  bank_name: string;
  bank_address: string;
  iban_germany?: string;
}

export function Profile() {
  const [profile, setProfile] = useState<ProfileData>({
    full_name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    country: '',
    postal_code: '',
    company_name: '',
    tax_id: '',
    passport_number: '',
    passport_country: '',
    passport_issue_date: '',
    passport_expiry_date: '',
    passport_place_of_birth: '',
    passport_image_url: '',
    address_australia: '',
    city_australia: '',
    postal_code_australia: '',
    address_germany: '',
    city_germany: '',
    postal_code_germany: '',
    company_germany: '',
    company_germany_registration: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [bankAccount, setBankAccount] = useState<BankAccount | null>(null);

  useEffect(() => {
    loadProfile();
    loadBankAccount();
  }, []);

  const loadProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (data) {
        setProfile(data);
      } else {
        setProfile(prev => ({ ...prev, email: user.email || '' }));
      }
    } catch (error) {
      console.error('Error loading profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadBankAccount = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from('bank_accounts')
        .select('account_holder, account_number, swift_code, bank_name, bank_address, iban')
        .eq('user_id', user.id)
        .eq('currency', 'AUD')
        .limit(1)
        .maybeSingle();

      if (data) {
        const germanyData = await supabase
          .from('bank_accounts')
          .select('iban')
          .eq('user_id', user.id)
          .eq('currency', 'EUR')
          .limit(1)
          .maybeSingle();

        setBankAccount({
          account_holder: data.account_holder,
          account_number: data.account_number,
          bic_swift: data.swift_code || '',
          bank_name: data.bank_name || '',
          bank_address: data.bank_address || '',
          iban_germany: germanyData.data?.iban || undefined,
        });
      }
    } catch (error) {
      console.error('Error loading bank account:', error);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage('');
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: existing } = await supabase
        .from('profiles')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();

      if (existing) {
        await supabase
          .from('profiles')
          .update({
            ...profile,
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', user.id);
      } else {
        await supabase
          .from('profiles')
          .insert({
            ...profile,
            user_id: user.id,
          });
      }

      setMessage('Profile saved successfully');
      setTimeout(() => setMessage(''), 3000);
    } catch (error) {
      setMessage('Error saving profile');
      console.error('Error saving profile:', error);
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateCIS = async () => {
    if (!bankAccount) {
      setMessage('No bank account found. Please add a bank account first.');
      return;
    }

    if (!profile.full_name || !profile.email) {
      setMessage('Please fill in at least your name and email before generating CIS.');
      return;
    }

    setGenerating(true);
    setMessage('');
    try {
      const pdfBlob = await generateCISPDF(profile, bankAccount);

      const url = URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `CIS_${profile.full_name.replace(/\s+/g, '_')}_${Date.now()}.pdf`;
      link.click();
      URL.revokeObjectURL(url);

      setMessage('CIS document generated successfully');
      setTimeout(() => setMessage(''), 3000);
    } catch (error) {
      setMessage('Error generating CIS document');
      console.error('Error generating CIS:', error);
    } finally {
      setGenerating(false);
    }
  };

  const handlePassportUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setMessage('Please upload an image file');
      return;
    }

    setUploading(true);
    setMessage('');
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/passport.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('passports')
        .upload(fileName, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('passports')
        .getPublicUrl(fileName);

      setProfile(prev => ({ ...prev, passport_image_url: publicUrl }));
      setMessage('Passport image uploaded successfully');
      setTimeout(() => setMessage(''), 3000);
    } catch (error) {
      setMessage('Error uploading passport image');
      console.error('Error uploading passport:', error);
    } finally {
      setUploading(false);
    }
  };

  const handleGeneratePersonalData = () => {
    setProfile(prev => ({
      ...prev,
      full_name: 'Steven Paul Kavanagh',
      email: 'steven.kavanagh@example.com',
      phone: '+61 3 9876 5432',
    }));
    setMessage('Personal data generated successfully');
    setTimeout(() => setMessage(''), 3000);
  };

  const handleGenerateCompanyData = () => {
    setProfile(prev => ({
      ...prev,
      company_name: 'Global Trading Partners Pty Ltd',
      tax_id: 'ABN 12 345 678 901',
    }));
    setMessage('Company data generated successfully');
    setTimeout(() => setMessage(''), 3000);
  };

  const handleGeneratePrimaryAddress = () => {
    setProfile(prev => ({
      ...prev,
      address: '456 Collins Street',
      city: 'Melbourne',
      country: 'Australia',
      postal_code: 'VIC 3000',
    }));
    setMessage('Primary address generated successfully');
    setTimeout(() => setMessage(''), 3000);
  };

  const handleGenerateSampleData = () => {
    setProfile(prev => ({
      ...prev,
      address_australia: '127 Queen Street',
      city_australia: 'Melbourne',
      postal_code_australia: 'VIC 3000',
      address_germany: 'Taunusanlage 12',
      city_germany: 'Frankfurt am Main',
      postal_code_germany: '60325',
      company_germany: 'Deutsche Handelsgesellschaft GmbH',
      company_germany_registration: 'HRB 47031',
    }));
    setMessage('Sample data generated successfully');
    setTimeout(() => setMessage(''), 3000);
  };

  const handleGenerateBankAccount = async () => {
    setSaving(true);
    setMessage('');
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: existingAusAccount } = await supabase
        .from('bank_accounts')
        .select('*')
        .eq('user_id', user.id)
        .eq('currency', 'AUD')
        .maybeSingle();

      const { data: existingGerAccount } = await supabase
        .from('bank_accounts')
        .select('*')
        .eq('user_id', user.id)
        .eq('currency', 'EUR')
        .maybeSingle();

      let ausAccount, gerAccount;

      if (!existingAusAccount) {
        const australiaAccount = {
          user_id: user.id,
          account_holder: 'Steven Paul Kavanagh',
          account_number: 'AU45237689234567890123',
          swift_code: 'CTBAAU2S',
          bank_name: 'Commonwealth Bank of Australia',
          bank_address: 'Ground Floor, Tower 1, 201 Sussex Street, Sydney NSW 2000, Australia',
          account_type: 'checking',
          currency: 'AUD',
          balance: 125000.00,
          status: 'active',
          is_active: true,
        };

        const { data, error: ausError } = await supabase
          .from('bank_accounts')
          .insert(australiaAccount)
          .select()
          .single();

        if (ausError) throw ausError;
        ausAccount = data;
      } else {
        ausAccount = existingAusAccount;
      }

      if (!existingGerAccount) {
        const germanyAccount = {
          user_id: user.id,
          account_holder: 'Steven Paul Kavanagh',
          account_number: 'DE89370400440532013000',
          iban: 'DE89370400440532013000',
          swift_code: 'DEUTDEFF',
          bank_name: 'Deutsche Bank AG',
          bank_address: 'Taunusanlage 12, 60325 Frankfurt am Main, Germany',
          account_type: 'checking',
          currency: 'EUR',
          balance: 85000.00,
          status: 'active',
          is_active: true,
        };

        const { data, error: gerError } = await supabase
          .from('bank_accounts')
          .insert(germanyAccount)
          .select()
          .single();

        if (gerError) throw gerError;
        gerAccount = data;
      } else {
        gerAccount = existingGerAccount;
      }

      setBankAccount({
        account_holder: ausAccount.account_holder,
        account_number: ausAccount.account_number,
        bic_swift: ausAccount.swift_code || '',
        bank_name: ausAccount.bank_name || '',
        bank_address: ausAccount.bank_address || '',
        iban_germany: gerAccount.iban || undefined,
      });

      const accountsMsg = !existingAusAccount || !existingGerAccount
        ? 'Bank accounts created successfully (Australia & Germany)'
        : 'Bank accounts loaded successfully (Australia & Germany)';

      setMessage(accountsMsg);
      setTimeout(() => setMessage(''), 3000);
    } catch (error) {
      setMessage('Error with bank accounts');
      console.error('Error with bank accounts:', error);
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (field: keyof ProfileData, value: string) => {
    setProfile(prev => ({ ...prev, [field]: value }));
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-400"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-white mb-2">Profile Settings</h2>
          <p className="text-slate-400">Manage your personal and banking information</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={handleSave}
            disabled={saving}
            className="bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-800 disabled:opacity-50 text-white px-6 py-3 rounded-lg flex items-center gap-2 transition-all shadow-lg hover:shadow-emerald-500/30"
          >
            <Save size={20} />
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
          <button
            onClick={handleGenerateCIS}
            disabled={generating || !bankAccount}
            className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:from-blue-800 disabled:to-indigo-800 disabled:opacity-50 text-white px-6 py-3 rounded-lg flex items-center gap-2 transition-all shadow-lg hover:shadow-blue-500/30"
          >
            <Download size={20} />
            {generating ? 'Generating...' : 'Generate CIS'}
          </button>
        </div>
      </div>

      {message && (
        <div className={`${message.includes('Error') ? 'bg-red-500/10 border-red-500 text-red-400' : 'bg-emerald-500/10 border-emerald-500 text-emerald-400'} border px-4 py-3 rounded-lg`}>
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/50 border border-slate-700 rounded-lg p-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="bg-emerald-500/10 p-3 rounded-lg">
                <User className="w-6 h-6 text-emerald-400" />
              </div>
              <h3 className="text-xl font-semibold text-white">Personal Information</h3>
            </div>
            <button
              onClick={handleGeneratePersonalData}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg flex items-center gap-2 text-sm transition-all"
            >
              <Sparkles size={16} />
              Generate Sample
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Full Name
              </label>
              <input
                type="text"
                value={profile.full_name}
                onChange={(e) => handleChange('full_name', e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-emerald-500"
                placeholder="John Doe"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="email"
                  value={profile.email}
                  onChange={(e) => handleChange('email', e.target.value)}
                  className="w-full bg-slate-800 border border-slate-600 rounded-lg pl-10 pr-4 py-2 text-white focus:outline-none focus:border-emerald-500"
                  placeholder="john@example.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Phone Number
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="tel"
                  value={profile.phone}
                  onChange={(e) => handleChange('phone', e.target.value)}
                  className="w-full bg-slate-800 border border-slate-600 rounded-lg pl-10 pr-4 py-2 text-white focus:outline-none focus:border-emerald-500"
                  placeholder="+1 234 567 8900"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="bg-slate-900/50 border border-slate-700 rounded-lg p-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="bg-blue-500/10 p-3 rounded-lg">
                <Building className="w-6 h-6 text-blue-400" />
              </div>
              <h3 className="text-xl font-semibold text-white">Company Information</h3>
            </div>
            <button
              onClick={handleGenerateCompanyData}
              className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg flex items-center gap-2 text-sm transition-all"
            >
              <Sparkles size={16} />
              Generate Sample
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Company Name
              </label>
              <input
                type="text"
                value={profile.company_name}
                onChange={(e) => handleChange('company_name', e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-blue-500"
                placeholder="Acme Corporation"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Tax ID / VAT Number
              </label>
              <input
                type="text"
                value={profile.tax_id}
                onChange={(e) => handleChange('tax_id', e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-blue-500"
                placeholder="123456789"
              />
            </div>
          </div>
        </div>

        <div className="bg-slate-900/50 border border-slate-700 rounded-lg p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="bg-purple-500/10 p-3 rounded-lg">
                <MapPin className="w-6 h-6 text-purple-400" />
              </div>
              <h3 className="text-xl font-semibold text-white">Address Information</h3>
            </div>
            <button
              onClick={handleGeneratePrimaryAddress}
              className="bg-purple-600 hover:bg-purple-700 text-white px-3 py-1.5 rounded-lg flex items-center gap-2 text-sm transition-all"
            >
              <Sparkles size={16} />
              Generate Sample
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Street Address
              </label>
              <input
                type="text"
                value={profile.address}
                onChange={(e) => handleChange('address', e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-purple-500"
                placeholder="123 Main Street"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                City
              </label>
              <input
                type="text"
                value={profile.city}
                onChange={(e) => handleChange('city', e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-purple-500"
                placeholder="New York"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Postal Code
              </label>
              <input
                type="text"
                value={profile.postal_code}
                onChange={(e) => handleChange('postal_code', e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-purple-500"
                placeholder="10001"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Country
              </label>
              <input
                type="text"
                value={profile.country}
                onChange={(e) => handleChange('country', e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-purple-500"
                placeholder="United States"
              />
            </div>
          </div>
        </div>

        <div className="bg-slate-900/50 border border-slate-700 rounded-lg p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="bg-pink-500/10 p-3 rounded-lg">
                <CreditCard className="w-6 h-6 text-pink-400" />
              </div>
              <h3 className="text-xl font-semibold text-white">Passport Information</h3>
            </div>
            <label className="bg-pink-600 hover:bg-pink-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 cursor-pointer transition-all">
              <Upload size={18} />
              {uploading ? 'Uploading...' : 'Upload Passport'}
              <input
                type="file"
                accept="image/*"
                onChange={handlePassportUpload}
                className="hidden"
                disabled={uploading}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Passport Number
              </label>
              <input
                type="text"
                value={profile.passport_number}
                onChange={(e) => handleChange('passport_number', e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-pink-500"
                placeholder="PB1234975"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Country
              </label>
              <input
                type="text"
                value={profile.passport_country}
                onChange={(e) => handleChange('passport_country', e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-pink-500"
                placeholder="Australia"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Place of Birth
              </label>
              <input
                type="text"
                value={profile.passport_place_of_birth}
                onChange={(e) => handleChange('passport_place_of_birth', e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-pink-500"
                placeholder="Windlesham"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Issue Date
              </label>
              <input
                type="date"
                value={profile.passport_issue_date}
                onChange={(e) => handleChange('passport_issue_date', e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-pink-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Expiry Date
              </label>
              <input
                type="date"
                value={profile.passport_expiry_date}
                onChange={(e) => handleChange('passport_expiry_date', e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-pink-500"
              />
            </div>
          </div>

          {profile.passport_image_url && (
            <div className="mt-4">
              <p className="text-sm text-slate-400 mb-2">Uploaded Passport</p>
              <img
                src={profile.passport_image_url}
                alt="Passport"
                className="max-w-md rounded-lg border border-slate-600"
              />
            </div>
          )}
        </div>

        <div className="bg-slate-900/50 border border-slate-700 rounded-lg p-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="bg-orange-500/10 p-3 rounded-lg">
                <MapPin className="w-6 h-6 text-orange-400" />
              </div>
              <h3 className="text-xl font-semibold text-white">Australia Address</h3>
            </div>
            <button
              onClick={handleGenerateSampleData}
              className="bg-orange-600 hover:bg-orange-700 text-white px-3 py-1.5 rounded-lg flex items-center gap-2 text-sm transition-all"
            >
              <Sparkles size={16} />
              Generate Sample
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Street Address
              </label>
              <input
                type="text"
                value={profile.address_australia}
                onChange={(e) => handleChange('address_australia', e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-orange-500"
                placeholder="127 Queen Street"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                City
              </label>
              <input
                type="text"
                value={profile.city_australia}
                onChange={(e) => handleChange('city_australia', e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-orange-500"
                placeholder="Melbourne"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Postal Code
              </label>
              <input
                type="text"
                value={profile.postal_code_australia}
                onChange={(e) => handleChange('postal_code_australia', e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-orange-500"
                placeholder="VIC 3000"
              />
            </div>
          </div>
        </div>

        <div className="bg-slate-900/50 border border-slate-700 rounded-lg p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="bg-red-500/10 p-3 rounded-lg">
              <Building className="w-6 h-6 text-red-400" />
            </div>
            <h3 className="text-xl font-semibold text-white">Germany Address & Company</h3>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Street Address
              </label>
              <input
                type="text"
                value={profile.address_germany}
                onChange={(e) => handleChange('address_germany', e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-red-500"
                placeholder="Taunusanlage 12"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                City
              </label>
              <input
                type="text"
                value={profile.city_germany}
                onChange={(e) => handleChange('city_germany', e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-red-500"
                placeholder="Frankfurt am Main"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Postal Code
              </label>
              <input
                type="text"
                value={profile.postal_code_germany}
                onChange={(e) => handleChange('postal_code_germany', e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-red-500"
                placeholder="60325"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Company Name
              </label>
              <input
                type="text"
                value={profile.company_germany}
                onChange={(e) => handleChange('company_germany', e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-red-500"
                placeholder="Deutsche Handelsgesellschaft GmbH"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Registration Number
              </label>
              <input
                type="text"
                value={profile.company_germany_registration}
                onChange={(e) => handleChange('company_germany_registration', e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-red-500"
                placeholder="HRB 47031"
              />
            </div>
          </div>
        </div>

        {bankAccount ? (
          <div className="bg-slate-900/50 border border-slate-700 rounded-lg p-6 lg:col-span-2">
            <div className="flex items-center gap-3 mb-6">
              <div className="bg-amber-500/10 p-3 rounded-lg">
                <FileText className="w-6 h-6 text-amber-400" />
              </div>
              <h3 className="text-xl font-semibold text-white">Banking Information</h3>
              <span className="ml-auto text-xs bg-emerald-500/10 text-emerald-400 px-3 py-1 rounded-full">
                Verified
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-slate-400 mb-1">Account Holder</p>
                <p className="text-white font-medium">{bankAccount.account_holder}</p>
              </div>
              <div>
                <p className="text-sm text-slate-400 mb-1">Account Number (Australia)</p>
                <p className="text-white font-mono text-sm">{bankAccount.account_number}</p>
              </div>
              <div>
                <p className="text-sm text-slate-400 mb-1">BIC/SWIFT Code</p>
                <p className="text-white font-mono">{bankAccount.bic_swift}</p>
              </div>
              <div>
                <p className="text-sm text-slate-400 mb-1">Bank Name</p>
                <p className="text-white">{bankAccount.bank_name}</p>
              </div>
              <div className="md:col-span-2">
                <p className="text-sm text-slate-400 mb-1">Bank Address</p>
                <p className="text-white text-sm">{bankAccount.bank_address}</p>
              </div>
              {bankAccount.iban_germany && (
                <div className="md:col-span-2 pt-4 border-t border-slate-700">
                  <p className="text-sm text-slate-400 mb-1">IBAN (Germany - Deutsche Bank)</p>
                  <p className="text-white font-mono text-sm">{bankAccount.iban_germany}</p>
                  <p className="text-xs text-slate-500 mt-1">Deutsche Bank AG, Frankfurt am Main</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-slate-900/50 border border-slate-700 rounded-lg p-6 lg:col-span-2">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="bg-amber-500/10 p-3 rounded-lg">
                  <FileText className="w-6 h-6 text-amber-400" />
                </div>
                <h3 className="text-xl font-semibold text-white">Banking Information</h3>
              </div>
              <button
                onClick={handleGenerateBankAccount}
                disabled={saving}
                className="bg-amber-600 hover:bg-amber-700 disabled:bg-amber-800 disabled:opacity-50 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-all"
              >
                <Sparkles size={18} />
                {saving ? 'Creating...' : 'Generate Bank Accounts (AUS & GER)'}
              </button>
            </div>

            <div className="text-center py-8">
              <p className="text-slate-400">No bank account found. Click the button above to generate sample banking information.</p>
            </div>
          </div>
        )}
      </div>

      <div className="bg-blue-500/10 border border-blue-500/50 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <FileText className="w-5 h-5 text-blue-400 mt-0.5" />
          <div>
            <h4 className="text-blue-400 font-semibold mb-1">About CIS Document</h4>
            <p className="text-sm text-slate-300">
              The Customer Information Sheet (CIS) is a comprehensive document containing your personal, company,
              and banking information. This document can be used for verification purposes and includes a QR code
              for quick authentication. Make sure to save your profile before generating the CIS.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
