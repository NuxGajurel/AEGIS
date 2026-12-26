"use client";
export const PrintButton = ({ label }: { label: string }) => <button type="button" className="btn btn-plain no-print" onClick={() => window.print()}>{label}</button>;
