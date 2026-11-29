import React, { useState } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { ArrowLeft, CheckCircle2, User, Phone, BookOpen, Bus, Home } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';

export const StudentRegisterPage: React.FC = () => {
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [gradeClass, setGradeClass] = useState('Grade 10');
  const [section, setSection] = useState('A');
  const [rollNo, setRollNo] = useState('');
  const [parentName, setParentName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [studentType, setStudentType] = useState<'Day Scholar' | 'Hostel'>('Day Scholar');
  const [busRoute, setBusRoute] = useState('Route 4 — City Center to Main Campus');
  const [hostelBlock, setHostelBlock] = useState('Tagore Boys Hostel (Block A)');
  const [hostelRoom, setHostelRoom] = useState('Room 204');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const navigate = useNavigate();

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      await API.post('/students', {
        name,
        email,
        gradeClass,
        section,
        rollNo,
        parentName,
        phone,
        address,
        studentType,
        busRoute: studentType === 'Day Scholar' ? busRoute : '',
        hostelBlock: studentType === 'Hostel' ? hostelBlock : '',
        hostelRoom: studentType === 'Hostel' ? hostelRoom : '',
      });
      setSuccess(true);
      setTimeout(() => {
        navigate('/students');
      }, 1500);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create student record.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate('/students')}
          className="p-2 rounded-full hover:bg-slate-100 text-slate-600 transition-all cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Register New Student</h1>
          <p className="text-xs font-semibold text-slate-500 mt-0.5">Enter details to enroll a new student</p>
        </div>
      </div>

      <div className="flex items-center justify-between px-4 py-3 bg-white rounded-2xl border border-slate-200/80 shadow-xs">
        <div className={`flex items-center gap-2 text-xs font-bold ${step >= 1 ? 'text-emerald-700' : 'text-slate-400'}`}>
          <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${step >= 1 ? 'bg-emerald-600 text-white' : 'bg-slate-100'}`}>1</span>
          <span>Personal Info</span>
        </div>
        <div className="h-0.5 w-12 bg-slate-200"></div>
        <div className={`flex items-center gap-2 text-xs font-bold ${step >= 2 ? 'text-emerald-700' : 'text-slate-400'}`}>
          <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${step >= 2 ? 'bg-emerald-600 text-white' : 'bg-slate-100'}`}>2</span>
          <span>Academic Allocation</span>
        </div>
        <div className="h-0.5 w-12 bg-slate-200"></div>
        <div className={`flex items-center gap-2 text-xs font-bold ${step >= 3 ? 'text-emerald-700' : 'text-slate-400'}`}>
          <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${step >= 3 ? 'bg-emerald-600 text-white' : 'bg-slate-100'}`}>3</span>
          <span>Guardian Details</span>
        </div>
      </div>

      <ElevatedCard hoverable={false}>
        {success ? (
          <div className="py-12 text-center space-y-3">
            <CheckCircle2 className="w-16 h-16 text-emerald-600 mx-auto animate-bounce" />
            <h3 className="text-lg font-bold text-slate-900">Student Created Successfully!</h3>
            <p className="text-xs text-slate-500">Redirecting to Student Directory...</p>
          </div>
        ) : (
          <form onSubmit={handleFinish} className="space-y-6">
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                {error}
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-slate-800 border-b pb-2 flex items-center gap-2">
                  <User className="w-4 h-4 text-emerald-600" /> Personal Details
                </h3>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Full Student Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Aarav Sharma"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-4 py-2.5 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    placeholder="aarav@student.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-4 py-2.5 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Residential Address</label>
                  <input
                    type="text"
                    placeholder="Green Park, New Delhi"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-4 py-2.5 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="pt-2 text-right">
                  <PillButton type="button" variant="green" onClick={() => setStep(2)}>Next: Academic Allocation</PillButton>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-slate-800 border-b pb-2 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-blue-600" /> Academic Class Allocation
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Class / Grade</label>
                    <select
                      value={gradeClass}
                      onChange={(e) => setGradeClass(e.target.value)}
                      className="w-full px-4 py-2.5 text-xs font-semibold rounded-full border border-slate-200 focus:outline-none focus:border-blue-500"
                    >
                      <option>Grade 10</option>
                      <option>Grade 9</option>
                      <option>Grade 8</option>
                      <option>Grade 11-Science</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Section</label>
                    <select
                      value={section}
                      onChange={(e) => setSection(e.target.value)}
                      className="w-full px-4 py-2.5 text-xs font-semibold rounded-full border border-slate-200 focus:outline-none focus:border-blue-500"
                    >
                      <option>Section A</option>
                      <option>Section B</option>
                      <option>Section C</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Assign Roll Number</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 1045"
                    value={rollNo}
                    onChange={(e) => setRollNo(e.target.value)}
                    className="w-full px-4 py-2.5 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-blue-500"
                  />
                </div>

                {/* Residential Category Choice: Hostel vs Day Scholar */}
                <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2.5">
                  <label className="block text-xs font-bold text-slate-800">
                    Residential Category (Where does the student belong?)
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setStudentType('Day Scholar')}
                      className={`p-2.5 rounded-xl border text-left text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                        studentType === 'Day Scholar'
                          ? 'bg-amber-50 border-amber-300 text-amber-900 ring-2 ring-amber-400'
                          : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      <Bus className="w-4 h-4 text-amber-600" />
                      <span>Day Scholar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudentType('Hostel')}
                      className={`p-2.5 rounded-xl border text-left text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                        studentType === 'Hostel'
                          ? 'bg-purple-50 border-purple-300 text-purple-900 ring-2 ring-purple-400'
                          : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      <Home className="w-4 h-4 text-purple-600" />
                      <span>Hostel Resident</span>
                    </button>
                  </div>

                  {studentType === 'Day Scholar' ? (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Bus Route</label>
                      <select
                        value={busRoute}
                        onChange={(e) => setBusRoute(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 bg-white"
                      >
                        <option value="Route 4 — City Center to Main Campus">Route 4 — City Center to Main Campus</option>
                        <option value="Route 8 — South Extension Express">Route 8 — South Extension Express</option>
                        <option value="Route 12 — Green Park Express">Route 12 — Green Park Express</option>
                        <option value="Route 15 — Rohini & Pitampura Line">Route 15 — Rohini & Pitampura Line</option>
                      </select>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Hostel Block</label>
                        <select
                          value={hostelBlock}
                          onChange={(e) => setHostelBlock(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 bg-white"
                        >
                          <option value="Tagore Boys Hostel (Block A)">Tagore Boys Hostel (Block A)</option>
                          <option value="Sarojini Girls Hostel (Block B)">Sarojini Girls Hostel (Block B)</option>
                          <option value="Ramanujan Scholars Hostel (Block C)">Ramanujan Scholars Hostel (Block C)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Room No</label>
                        <input
                          type="text"
                          placeholder="e.g. Room 204"
                          value={hostelRoom}
                          onChange={(e) => setHostelRoom(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 bg-white"
                        />
                      </div>
                    </div>
                  )}
                </div>
                <div className="pt-2 flex justify-between">
                  <PillButton type="button" variant="outline" onClick={() => setStep(1)}>Back</PillButton>
                  <PillButton type="button" variant="blue" onClick={() => setStep(3)}>Next: Guardian Info</PillButton>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-slate-800 border-b pb-2 flex items-center gap-2">
                  <Phone className="w-4 h-4 text-emerald-600" /> Guardian & Contact Information
                </h3>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Parent / Guardian Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rajesh Sharma"
                    value={parentName}
                    onChange={(e) => setParentName(e.target.value)}
                    className="w-full px-4 py-2.5 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Emergency Phone Number</label>
                  <input
                    type="tel"
                    required
                    placeholder="+91 98765 43210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-4 py-2.5 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="pt-2 flex justify-between">
                  <PillButton type="button" variant="outline" onClick={() => setStep(2)}>Back</PillButton>
                  <PillButton type="submit" variant="green" disabled={submitting}>
                    {submitting ? 'Creating Record...' : 'Save & Register Student'}
                  </PillButton>
                </div>
              </div>
            )}
          </form>
        )}
      </ElevatedCard>
    </div>
  );
};
