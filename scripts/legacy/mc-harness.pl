#!/usr/bin/perl
# Run the original MATHCOUNTS templates (saab/allmcp/anykind/pN.cgi) offline
# and print what each one generates, as JSON lines — one line per template
# per seed. Used by scripts/import-banks.py; never runs on the web server.
#
#   perl scripts/legacy/mc-harness.pl saab/mc.cgi saab/allmcp/anykind 1 2 3
#
# The helper library is mc.cgi from `sub MessageScore` to the end (the
# template helpers AddNoise, SimplifyFraction, choose, …), loaded with two
# Perl-5.40 fixes. FinishProblem/MakeImage/param are stubbed: nothing is
# printed, no files are written, no Mathematica is called.
no warnings;
# (no strict: the legacy code relies on globals and barewords)
use JSON::PP;
my ($cgi, $dir, @seeds) = @ARGV;
my $src = do { local (@ARGV, $/) = $cgi; <> };
$src = substr($src, index($src, "sub MessageScore"));
$src =~ s/defined\s*\((\@\w+)\)/($1)/g;
eval "$src\n1;" or die "library: $@";
{ no warnings 'redefine';
  *main::FinishProblem = sub { $main::captured = 1; };
  *main::MakeImage = sub { return ""; };
  *main::param = sub { return undef; };
}
$www = "MCGIF:"; $blue = "<font color='blue'>";
$OneWay = "<br>Here is one way of doing this problem:<br>"; $AnotherWay = "<br>Another way:<br>";
$TurnHelpOn = 1; $mmaOn = 0; $gridin = 0;
$CD = "(Countdown) "; $SP = "(Sprint) "; $TA = "(Target) "; $TE = "(Team) ";
$KA = " kind=algebra"; $KP = " kind=probability"; $KC = " kind=counting "; $KG = " kind=geometry";
opendir(my $D, $dir) or die "$dir: $!";
my @files = sort { ($a =~ /(\d+)/)[0] <=> ($b =~ /(\d+)/)[0] } grep { /^p\d+\.cgi$/ } readdir($D);
my $json = JSON::PP->new->canonical;
for my $f (@files) {
  my $text = do { local (@ARGV, $/) = "$dir/$f"; <> };
  $text =~ s/\}\s*\n\s*i\s*\n(\s*\$prob=)/}\n$1/ if $f eq 'p187.cgi'; # stray "i" line (an editor typo) before $prob
  my ($topic) = $text =~ /#problem\s+\d+\s+\$(K[AGPC])/;
  for my $seed (@seeds) {
    srand($seed);
    our ($prob, $saa, $sbb, $scc, $sdd, $see, $solution_to_save) = ('') x 7;
    $main::captured = 0; $mmaOn = 0;
    my $ok = eval { eval $text; die $@ if $@; 1 };
    my %o = (file => $f, seed => $seed+0, topic => $topic // "");
    if (!$ok || !$main::captured) { $o{error} = "$@" || "no FinishProblem"; }
    else { @o{qw(question answer solution)} = ("$prob", "$saa", "$solution_to_save"); $o{distractors} = ["$sbb", "$scc", "$sdd", "$see"]; }
    print $json->encode(\%o), "\n";
  }
}
