import './style.css'
export const metadata = {
  title: 'Crave | Less deciding. More enjoying.',
  description: 'Find a meal in Yerevan that fits your cravings, time and budget.',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
