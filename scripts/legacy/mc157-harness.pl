#!/usr/bin/perl
# Run the original 157 one-by-one MATHCOUNTS problems
# (saab/mathdrills/mathc_table.cgi, subs Problem1..Problem157) offline and
# print JSON lines: one per problem per seed. See scripts/import-banks.py.
#   perl scripts/legacy/mc157-harness.pl saab/mathdrills/mathc_table.cgi 1 2 3
no warnings;
use JSON::PP;
my ($cgi, @seeds) = @ARGV;
my $src = do { local (@ARGV, $/) = $cgi; <> };
$src = substr($src, index($src, "sub NewProblem"));       # helper subs + Problem1..157 (no page code)
$src =~ s/defined\s*\((\@\w+)\)/($1)/g;
sub param { return undef; } sub cookie { return undef; }
{ open(my $null, '>', '/dev/null'); my $old = select($null); eval "$src\n1;" or die "library: $@"; select($old); }
$blue = "<font color='blue'>"; $OneWay = "";
my $json = JSON::PP->new->canonical;
for my $n (1 .. 157) {
  for my $seed (@seeds) {
    srand($seed);
    ($problem, $saa, $sbb, $scc, $sdd, $see, $help) = ('') x 7;
    my $ok = eval { &{"Problem$n"}(); 1 };
    my %o = (file => "Problem$n", seed => $seed + 0);
    if (!$ok) { $o{error} = "$@"; }
    else { @o{qw(question answer solution)} = ("$problem", "$saa", "$help"); $o{distractors} = ["$sbb", "$scc", "$sdd", "$see"]; }
    print $json->encode(\%o), "\n";
  }
}
