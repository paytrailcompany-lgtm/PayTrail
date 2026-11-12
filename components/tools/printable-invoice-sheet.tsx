'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { formatINR, formatDate, amountInWordsINR } from '@/lib/utils';
import { Smartphone, Landmark, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface FreeInvoiceItem {
  id: string;
  description: string;
  quantity: number;
  rateINR: number;
  amountINR: number;
}

export interface FreeInvoiceData {
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  creatorBusinessName: string;
  creatorFullName: string;
  creatorAddress: string;
  creatorPan: string;
  creatorGstin: string;
  creatorUpiId: string;
  creatorBankName?: string;
  creatorAccountNumber?: string;
  creatorIfsc?: string;
  creatorBeneficiaryName?: string;
  clientName: string;
  clientAddress: string;
  clientGstin: string;
  clientEmail?: string;
  lineItems: FreeInvoiceItem[];
  gstRate: number; // 0, 5, 12, 18, 28
  tdsRate: number; // 0, 1, 2, 10
  isIntraState: boolean;
  notes?: string;
  qrCodeDataUrl?: string;
}

interface PrintableInvoiceSheetProps {
  data: FreeInvoiceData;
  className?: string;
}

export function PrintableInvoiceSheet({ data, className }: PrintableInvoiceSheetProps) {
  const subtotalINR = data.lineItems.reduce((acc, item) => acc + (item.amountINR || 0), 0);
  const gstAmountINR = data.gstRate > 0 ? Math.round(subtotalINR * (data.gstRate / 100)) : 0;
  const totalWithGstINR = subtotalINR + gstAmountINR;
  const tdsAmountINR = data.tdsRate > 0 ? Math.round(subtotalINR * (data.tdsRate / 100)) : 0;
  const netPayableINR = Math.max(0, totalWithGstINR - tdsAmountINR);

  const amountWords = amountInWordsINR(Math.round(netPayableINR * 100));

  // Construct standard UPI deep link for scanning
  const upiPaymentUrl = data.creatorUpiId
    ? `upi://pay?pa=${encodeURIComponent(data.creatorUpiId)}&pn=${encodeURIComponent(
        data.creatorBusinessName || data.creatorFullName || 'Creator'
      )}&am=${netPayableINR.toFixed(2)}&cu=INR&tn=${encodeURIComponent(`Inv ${data.invoiceNumber}`)}`
    : null;

  return (
    <div
      className={cn(
        'bg-white text-zinc-900 rounded-2xl border-2 border-foreground shadow-hard print:shadow-none print:border-none print:p-0 print:m-0 w-full max-w-4xl mx-auto p-6 sm:p-10 space-y-7 relative overflow-hidden select-text text-left font-sans',
        className
      )}
    >
      {/* 1. Header: Classification & Dates */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-6 border-b border-zinc-200">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-500 font-mono">
              TAX INVOICE
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-zinc-100 text-zinc-700 border border-zinc-300">
              ORIGINAL FOR RECIPIENT
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-zinc-950 font-display">
            {data.creatorBusinessName || data.creatorFullName || 'Creator Studio'}
          </h1>
          {data.creatorFullName && (
            <p className="text-xs text-zinc-600">{data.creatorFullName}</p>
          )}
          <p className="text-xs text-zinc-500 max-w-xs whitespace-pre-wrap leading-relaxed">
            {data.creatorAddress || 'Registered Business Address'}
          </p>

          <div className="pt-2 flex flex-col gap-0.5 text-xs text-zinc-600 font-mono">
            {data.creatorPan && (
              <span>
                PAN: <strong>{data.creatorPan}</strong>
              </span>
            )}
            {data.creatorGstin && (
              <span>
                GSTIN: <strong>{data.creatorGstin}</strong>
              </span>
            )}
          </div>
        </div>

        <div className="space-y-2 sm:text-right">
          <div className="space-y-1 pt-1">
            <div className="text-[11px] text-zinc-500 font-mono uppercase">Invoice Number</div>
            <div className="text-xl font-bold tracking-tight font-mono text-zinc-950">
              {data.invoiceNumber || 'INV-001'}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-col gap-2 pt-2 text-xs">
            <div>
              <span className="text-zinc-500 block font-mono text-[10px] uppercase">
                Issue Date
              </span>
              <span className="font-semibold text-zinc-900 font-mono">
                {data.issueDate ? formatDate(data.issueDate) : formatDate(new Date().toISOString())}
              </span>
            </div>

            <div>
              <span className="text-zinc-500 block font-mono text-[10px] uppercase">
                Payment Due Date
              </span>
              <span className="font-bold text-brand-dark font-mono">
                {data.dueDate ? formatDate(data.dueDate) : formatDate(new Date().toISOString())}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Bill To: Brand / Client Details */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 p-4 rounded-xl bg-zinc-50/80 border border-zinc-200 text-xs">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 font-mono block mb-1">
            Billed To (Client / Sponsor)
          </span>
          <div className="font-bold text-sm text-zinc-950">
            {data.clientName || 'Client / Sponsor Brand Name'}
          </div>
          <p className="text-zinc-600 mt-1 whitespace-pre-wrap">
            {data.clientAddress || 'Client Billing Address, City, State, PIN'}
          </p>
          {data.clientGstin && (
            <div className="mt-1 font-mono text-zinc-700">
              GSTIN: <strong>{data.clientGstin}</strong>
            </div>
          )}
          {data.clientEmail && (
            <div className="mt-0.5 text-zinc-600">
              Email: {data.clientEmail}
            </div>
          )}
        </div>

        <div className="sm:border-l sm:border-zinc-200 sm:pl-6 space-y-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 font-mono block">
            Commercial Settlement Summary
          </span>
          <div className="text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-500">Applicable GST:</span>
              <span className="font-mono font-medium">{data.gstRate > 0 ? `${data.gstRate}% GST` : 'Exempt / 0%'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Applicable TDS:</span>
              <span className="font-mono font-medium">{data.tdsRate > 0 ? `${data.tdsRate}% TDS` : 'None / 0%'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Place of Supply:</span>
              <span className="font-mono font-medium">{data.isIntraState ? 'Intra-State (CGST + SGST)' : 'Inter-State (IGST)'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Line Items Table */}
      <div className="border border-zinc-200 rounded-xl overflow-x-auto no-scrollbar">
        <table className="w-full min-w-[480px] sm:min-w-0 text-left text-xs">
          <thead className="bg-zinc-100/80 border-b border-zinc-200 font-mono text-[11px] text-zinc-600 uppercase">
            <tr>
              <th className="py-2.5 px-3 w-10 text-center">#</th>
              <th className="py-2.5 px-4">Deliverable / Service Description</th>
              <th className="py-2.5 px-3 text-center w-16">Qty</th>
              <th className="py-2.5 px-4 text-right w-28">Rate (₹)</th>
              <th className="py-2.5 px-4 text-right w-32">Amount (₹)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            {data.lineItems.map((item, idx) => (
              <tr key={item.id || idx} className="hover:bg-zinc-50/50">
                <td className="py-3 px-3 text-center font-mono text-zinc-500">{idx + 1}</td>
                <td className="py-3 px-4 font-medium text-zinc-950">
                  {item.description || 'Campaign deliverable or sponsored content'}
                </td>
                <td className="py-3 px-3 text-center font-mono text-zinc-700">{item.quantity || 1}</td>
                <td className="py-3 px-4 text-right font-mono text-zinc-700">
                  {formatINR(Math.round((item.rateINR || 0) * 100))}
                </td>
                <td className="py-3 px-4 text-right font-mono font-semibold text-zinc-950">
                  {formatINR(Math.round((item.amountINR || 0) * 100))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 4. Financial Calculation Summary */}
      <div className="flex flex-col sm:flex-row justify-between gap-6 pt-2">
        <div className="space-y-3 sm:max-w-xs text-xs">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 font-mono block">
              Amount in Words
            </span>
            <p className="text-xs text-zinc-800 italic capitalize mt-0.5 font-medium leading-relaxed">
              {amountWords}
            </p>
          </div>

          {data.notes && (
            <div className="pt-2 border-t border-zinc-200">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 font-mono block">
                Terms & Campaign Notes
              </span>
              <p className="text-xs text-zinc-600 mt-0.5 whitespace-pre-wrap leading-relaxed">
                {data.notes}
              </p>
            </div>
          )}
        </div>

        {/* Calculations Table */}
        <div className="sm:w-80 space-y-2 text-xs border-t sm:border-t-0 pt-3 sm:pt-0">
          <div className="flex justify-between py-1 text-zinc-600">
            <span>Subtotal (Base Value):</span>
            <span className="font-mono font-semibold text-zinc-900">
              {formatINR(Math.round(subtotalINR * 100))}
            </span>
          </div>

          {data.gstRate > 0 && (
            <>
              {data.isIntraState ? (
                <>
                  <div className="flex justify-between py-1 text-zinc-600">
                    <span>CGST ({data.gstRate / 2}%):</span>
                    <span className="font-mono font-semibold text-zinc-900">
                      {formatINR(Math.round((gstAmountINR / 2) * 100))}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 text-zinc-600">
                    <span>SGST ({data.gstRate / 2}%):</span>
                    <span className="font-mono font-semibold text-zinc-900">
                      {formatINR(Math.round((gstAmountINR / 2) * 100))}
                    </span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between py-1 text-zinc-600">
                  <span>IGST ({data.gstRate}%):</span>
                  <span className="font-mono font-semibold text-zinc-900">
                    {formatINR(Math.round(gstAmountINR * 100))}
                  </span>
                </div>
              )}
              <div className="flex justify-between py-1 text-zinc-700 font-medium border-t border-zinc-200">
                <span>Invoice Total (with GST):</span>
                <span className="font-mono font-bold text-zinc-900">
                  {formatINR(Math.round(totalWithGstINR * 100))}
                </span>
              </div>
            </>
          )}

          {data.tdsRate > 0 && (
            <div className="flex justify-between py-1 text-amber-700 bg-amber-50/80 px-2 rounded-md font-mono text-[11px]">
              <span>Less: TDS ({data.tdsRate}% on base):</span>
              <span className="font-semibold">- {formatINR(Math.round(tdsAmountINR * 100))}</span>
            </div>
          )}

          <div className="flex justify-between py-2 border-t-2 border-zinc-900 text-sm font-bold text-zinc-950">
            <span>Net Bank Credit (Payable):</span>
            <span className="font-mono text-base text-brand-dark">
              {formatINR(Math.round(netPayableINR * 100))}
            </span>
          </div>
        </div>
      </div>

      {/* 5. Remittance & UPI QR Code */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-4 border-t border-zinc-200 bg-zinc-50/60 p-4 rounded-xl">
        {/* UPI QR Remittance */}
        <div className="space-y-2 flex flex-col items-center sm:items-start text-center sm:text-left">
          <div className="flex items-center gap-1.5">
            <Smartphone className="size-3.5 text-brand-dark" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-600 font-mono">
              Scan & Pay via UPI
            </span>
          </div>

          {data.qrCodeDataUrl ? (
            <div className="p-2 bg-white rounded-lg border border-zinc-300 shadow-xs">
              <Image
                src={data.qrCodeDataUrl}
                alt="UPI Payment QR Code"
                width={96}
                height={96}
                className="size-24 object-contain"
              />
            </div>
          ) : (
            <div className="size-24 rounded-lg bg-zinc-200/80 flex items-center justify-center text-[10px] font-mono text-zinc-500 border border-dashed border-zinc-300 p-2 text-center">
              Add UPI ID for QR Code
            </div>
          )}

          <div className="text-xs font-mono font-semibold text-zinc-900">
            {data.creatorUpiId || 'creator@upi'}
          </div>
        </div>

        {/* Bank Wire Information */}
        <div className="md:col-span-2 space-y-2 flex flex-col justify-center text-xs">
          <div className="flex items-center gap-2">
            <Landmark className="size-3.5 text-zinc-600" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-600 font-mono">
              Direct Bank Transfer (NEFT / RTGS / IMPS)
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-zinc-500 block text-[10px] uppercase font-mono">Beneficiary</span>
              <span className="font-medium text-zinc-900 block truncate">
                {data.creatorBeneficiaryName || data.creatorBusinessName || data.creatorFullName || 'Beneficiary'}
              </span>
            </div>

            <div>
              <span className="text-zinc-500 block text-[10px] uppercase font-mono">Bank Name</span>
              <span className="font-medium text-zinc-900 block truncate">
                {data.creatorBankName || 'HDFC Bank'}
              </span>
            </div>

            <div>
              <span className="text-zinc-500 block text-[10px] uppercase font-mono">Account Number</span>
              <span className="font-mono font-semibold text-zinc-900 block">
                {data.creatorAccountNumber || '•••• •••• ••••'}
              </span>
            </div>

            <div>
              <span className="text-zinc-500 block text-[10px] uppercase font-mono">IFSC Code</span>
              <span className="font-mono font-semibold text-zinc-900 block">
                {data.creatorIfsc || 'HDFC0001234'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 6. Free Footer Branding (Strictly per spec) */}
      <div className="pt-4 border-t border-zinc-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-zinc-500">
        <div className="flex items-center gap-1.5 font-mono">
          <span>Created with</span>
          <Link
            href="https://www.paytrail.online/signup"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-zinc-900 hover:text-brand hover:underline"
          >
            PayTrail
          </Link>
          <span>• Creator Finance & Automated Reminders</span>
        </div>

        <div className="text-[10px] font-mono text-zinc-400">
          This is a computer-generated tax invoice. No signature required.
        </div>
      </div>
    </div>
  );
}
